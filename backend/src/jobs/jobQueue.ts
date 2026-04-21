import { aiService } from '../modules/ai/aiService';
import { documentService } from '../modules/documents/documentService';
import { WorkflowEngine, CandidateStatus } from '../modules/workflow/workflowEngine';
import { skoraEvents, EVENTS } from '../events/eventBus';
import { query as dbQuery } from '../config/db';
import { createNotification } from '../modules/notification/notificationRoutes';

// File d'attente asynchrone en mémoire (remplace Bull/Redis)
class AsyncJobQueue {
  private queue: Array<{ name: string; handler: () => Promise<void> }> = [];
  private isProcessing = false;

  addJob(name: string, handler: () => Promise<void>) {
    console.log(`[JobQueue] ➕ Job ajouté : ${name}`);
    this.queue.push({ name, handler });
    this.processNext();
  }

  private async processNext() {
    if (this.isProcessing) return;
    this.isProcessing = true;

    while (this.queue.length > 0) {
      const job = this.queue.shift()!;
      try {
        console.log(`[JobQueue] ⚙️  Traitement : ${job.name}`);
        await job.handler();
        console.log(`[JobQueue] ✅ Terminé : ${job.name}`);
      } catch (err) {
        console.error(`[JobQueue] ❌ Échec : ${job.name}`, err);
      }
    }

    this.isProcessing = false;
  }
}

export const jobQueue = new AsyncJobQueue();

// === Listeners event-driven ===

// Quand un candidat est créé -> notifier RH + lancer l'analyse IA
skoraEvents.on(EVENTS.CANDIDATE_CREATED, (candidate) => {
  // Notification HR : nouvelle candidature reçue
  jobQueue.addJob(`notif-new-candidate:${candidate.id}`, async () => {
    const source = candidate.source === 'chatbot' ? 'via le chatbot' : 'manuellement';
    await createNotification(
      'NEW_CANDIDATE',
      '📩 Nouvelle candidature',
      `${candidate.firstName} ${candidate.lastName} a postulé pour le poste "${candidate.position || 'Non spécifié'}" ${source}.`,
      undefined, candidate.id, 'CANDIDATE'
    );
    console.log(`[Notification] 📩 HR notifié : nouvelle candidature de ${candidate.firstName} ${candidate.lastName}`);
  });

  jobQueue.addJob(`ai-analysis:${candidate.id}`, async () => {
    // Transition workflow : NOUVEAU -> EN_EVALUATION (sauf si déjà PRE_QUALIFIE via chatbot)
    try {
      const { rows: statusRows } = await dbQuery('SELECT status FROM candidates WHERE id = ?', [candidate.id]);
      const currentStatus = statusRows.length > 0 ? (statusRows[0] as any).status : 'NOUVEAU';
      const allowed = WorkflowEngine.getAllowedTransitions(currentStatus as CandidateStatus);
      if (allowed.includes(CandidateStatus.EN_EVALUATION)) {
        await WorkflowEngine.transitionCandidate(candidate.id, CandidateStatus.EN_EVALUATION);
      }
    } catch (err) {
      console.warn(`[AI] ⚠️ Transition EN_EVALUATION ignorée pour ${candidate.id}:`, err);
    }

    // Analyse IA asynchrone
    const result = await aiService.parseResume(candidate);

    // Émettre événement de fin d'analyse
    skoraEvents.emitAsync(EVENTS.AI_ANALYSIS_COMPLETE, {
      candidateId: candidate.id,
      result,
    });

    // Demander la génération du document récapitulatif
    skoraEvents.emitAsync(EVENTS.DOCUMENT_REQUESTED, {
      type: 'resume_summary',
      data: { ...candidate, result },
    });
  });
});

// Quand un document est demandé -> générer en arrière-plan et sauvegarder en DB
skoraEvents.on(EVENTS.DOCUMENT_REQUESTED, (request) => {
  jobQueue.addJob(`doc-gen:${request.type}:${request.id || 'auto'}`, async () => {
    const { v4: uuid } = await import('uuid');

    const doc = await documentService.generateReport(request.type, request.data);

    if (request.id) {
      // Mise à jour d'un document existant (créé par la route POST /generate)
      await dbQuery(
        'UPDATE documents SET title = ?, content = ?, status = ? WHERE id = ?',
        [doc.title, doc.content, 'GENERE', request.id]
      );
    } else {
      // Création automatique (déclenchement événementiel)
      const docId = uuid();
      await dbQuery(
        'INSERT INTO documents (id, title, type, entity_id, entity_type, content, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [docId, doc.title, request.type, request.entityId || null, request.entityType || null, doc.content, 'GENERE']
      );
      console.log(`[Document] 📄 Document auto-généré : ${doc.title} (${request.type})`);
    }

    skoraEvents.emitAsync(EVENTS.DOCUMENT_GENERATED, { ...doc, type: request.type });
  });
});

// Quand une évaluation est soumise -> déclencher actions selon la recommandation
skoraEvents.on(EVENTS.EVALUATION_SUBMITTED, (evaluation) => {
  jobQueue.addJob(`eval-process:${evaluation.evaluationId}`, async () => {
    const { recommendation, overallScore, candidateId, candidateName } = evaluation;

    if (recommendation === 'EMBAUCHER' && overallScore >= 4) {
      console.log(`[Evaluation] 🌟 Excellent candidat détecté : ${candidateName} (${overallScore}/5)`);
      skoraEvents.emitAsync(EVENTS.EVALUATION_SCORE_HIGH, {
        candidateId,
        candidateName,
        score: overallScore,
      });
      // Transition auto vers EN_ATTENTE_VALIDATION si possible
      try {
        const { rows } = await dbQuery('SELECT status FROM candidates WHERE id = ?', [candidateId]);
        if (rows.length > 0) {
          const status = (rows[0] as any).status;
          const allowed = WorkflowEngine.getAllowedTransitions(status as CandidateStatus);
          if (allowed.includes(CandidateStatus.EN_ATTENTE_VALIDATION)) {
            await WorkflowEngine.transitionCandidate(candidateId, CandidateStatus.EN_ATTENTE_VALIDATION);
            console.log(`[Evaluation] ✅ ${candidateName} → EN_ATTENTE_VALIDATION (auto)`);
          }
        }
      } catch (err) {
        console.warn(`[Evaluation] ⚠️ Transition auto échouée pour ${candidateName}:`, err);
      }
    }

    if (recommendation === 'REJETER') {
      console.log(`[Evaluation] ❌ Candidat rejeté par évaluation : ${candidateName}`);
      skoraEvents.emitAsync(EVENTS.EVALUATION_REJECTED, {
        candidateId,
        candidateName,
        score: overallScore,
      });
    }

    // === Notification candidat : évaluation soumise ===
    try {
      const { rows: cRows } = await dbQuery('SELECT email FROM candidates WHERE id = ?', [candidateId]);
      if (cRows.length > 0) {
        const cEmail = (cRows[0] as any).email;
        const { rows: uRows } = await dbQuery("SELECT id FROM users WHERE email = ? AND role = 'CANDIDATE'", [cEmail]);
        if (uRows.length > 0) {
          const statusMsg = recommendation === 'EMBAUCHER'
            ? 'Votre profil a retenu notre attention ! Les prochaines étapes vous seront communiquées.'
            : recommendation === 'REJETER'
              ? 'Après évaluation, votre candidature n\'a pas été retenue pour la suite du processus.'
              : 'Votre candidature est en cours d\'examen. Nous reviendrons vers vous prochainement.';
          await createNotification(
            'APPLICATION_UPDATE',
            '📊 Votre candidature a été évaluée',
            statusMsg,
            (uRows[0] as any).id, candidateId, 'CANDIDATE'
          );
          console.log(`[Notification] 📬 Candidat notifié de l'évaluation : ${candidateName}`);
        }
      }
    } catch (err) {
      console.error('[Notification] Erreur notif candidat (eval):', err);
    }

    // === AUTO-GÉNÉRATION : Compte rendu d'entretien ===
    try {
      // Récupérer infos complètes du candidat + évaluation
      const { rows: candRows } = await dbQuery('SELECT * FROM candidates WHERE id = ?', [candidateId]);
      const { rows: evalRows } = await dbQuery('SELECT * FROM evaluations WHERE id = ?', [evaluation.evaluationId]);
      const { rows: userRows } = await dbQuery('SELECT first_name, last_name FROM users WHERE id = ?', [evaluation.evaluatorId]);

      const candidate = candRows[0] as any;
      const evalData = evalRows[0] as any;
      const evaluator = userRows[0] as any;

      skoraEvents.emitAsync(EVENTS.DOCUMENT_REQUESTED, {
        type: 'compte_rendu_entretien',
        entityId: candidateId,
        entityType: 'CANDIDATE',
        data: {
          evaluationId: evaluation.evaluationId,
          candidateName: candidateName,
          candidatePosition: candidate?.position || 'Non spécifié',
          candidateAiScore: candidate?.ai_score,
          evaluatorName: evaluator ? `${evaluator.first_name} ${evaluator.last_name}` : 'N/A',
          criteriaScores: JSON.parse(evalData?.criteria_scores || '[]'),
          overallScore,
          feedback: evaluation.feedback || evalData?.feedback,
          recommendation: evaluation.recommendation || evalData?.recommendation,
        },
      });
      console.log(`[Evaluation] 📄 Compte rendu d'entretien demandé pour ${candidateName}`);
    } catch (err) {
      console.error(`[Evaluation] ❌ Erreur génération compte rendu :`, err);
    }
  });
});

console.log('🔔 Event listeners initialisés (JobQueue prêt)');

// === Listeners Approval ===
skoraEvents.on(EVENTS.CANDIDATE_APPROVED, (data) => {
  jobQueue.addJob(`onboard-employee:${data.candidateId}`, async () => {
    const { v4: uuid } = await import('uuid');

    // Create employee from approved candidate
    const empId = uuid();
    await dbQuery(
      'INSERT INTO employees (id, first_name, last_name, email, position, start_date, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [empId, data.firstName, data.lastName, data.email, data.position, new Date().toISOString().split('T')[0], 'ACTIF']
    );
    console.log(`[Approval] ✅ Employé créé : ${data.firstName} ${data.lastName}`);

    skoraEvents.emitAsync(EVENTS.EMPLOYEE_CREATED, { employeeId: empId, ...data });

    // Auto-create onboarding
    const onbId = uuid();
    const tasks = JSON.stringify([
      { key: 'contract', label: 'Signature du contrat', done: false },
      { key: 'it_setup', label: 'Configuration IT (email, accès)', done: false },
      { key: 'badge', label: 'Badge & accès locaux', done: false },
      { key: 'team_intro', label: 'Présentation à l\'équipe', done: false },
      { key: 'training', label: 'Formation initiale', done: false },
      { key: 'mentor', label: 'Attribution d\'un mentor', done: false },
      { key: 'first_review', label: 'Premier point de suivi', done: false },
    ]);
    await dbQuery(
      'INSERT INTO onboardings (id, employee_id, candidate_id, status, start_date, tasks, progress) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [onbId, empId, data.candidateId, 'EN_COURS', new Date().toISOString().split('T')[0], tasks, 0]
    );
    console.log(`[Approval] 🚀 Onboarding auto-créé pour ${data.firstName} ${data.lastName}`);

    skoraEvents.emitAsync(EVENTS.ONBOARDING_STARTED, { onboardingId: onbId, employeeId: empId });

    // Notification
    await createNotification(
      'APPROVAL',
      'Candidat approuvé',
      `${data.firstName} ${data.lastName} a été approuvé et son onboarding a démarré.`,
      undefined, data.candidateId, 'CANDIDATE'
    );
  });
});

// === Listeners Turnover ===
skoraEvents.on(EVENTS.TURNOVER_RISK_HIGH, (data) => {
  jobQueue.addJob(`turnover-alert:${data.employeeId}`, async () => {
    await createNotification(
      'TURNOVER_ALERT',
      '⚠️ Risque de turnover élevé',
      `${data.employeeName} présente un risque de départ élevé (score: ${data.riskScore}%). Facteurs: ${data.factors.join(', ')}`,
      undefined, data.employeeId, 'EMPLOYEE'
    );
    console.log(`[Turnover] ⚠️ Alerte générée pour ${data.employeeName} (score: ${data.riskScore}%)`);
  });
});

// === Listeners Onboarding ===
skoraEvents.on(EVENTS.ONBOARDING_COMPLETED, (data) => {
  jobQueue.addJob(`onboarding-complete:${data.onboardingId}`, async () => {
    const { rows } = await dbQuery(
      'SELECT e.first_name, e.last_name FROM employees e WHERE e.id = ?', [data.employeeId]
    );
    const name = rows.length > 0 ? `${(rows[0] as any).first_name} ${(rows[0] as any).last_name}` : 'Employé';
    await createNotification(
      'ONBOARDING',
      'Onboarding terminé',
      `L'intégration de ${name} est terminée avec succès.`,
      undefined, data.employeeId, 'EMPLOYEE'
    );
    console.log(`[Onboarding] ✅ Onboarding terminé pour ${name}`);
  });
});

// === Listeners Approval Decision (notifications HR + candidat + document auto) ===
skoraEvents.on(EVENTS.APPROVAL_DECIDED, (data) => {
  jobQueue.addJob(`approval-notify:${data.approvalId}`, async () => {
    const icon = data.decision === 'APPROUVE' ? '✅' : '❌';

    // Notification pour les RH
    await createNotification(
      'APPROVAL',
      `${icon} Décision RH`,
      `${data.candidateName} a été ${data.decision === 'APPROUVE' ? 'approuvé(e)' : 'rejeté(e)'}.${data.comments ? ' Commentaire: ' + data.comments : ''}`,
      undefined, data.candidateId, 'CANDIDATE'
    );

    // Notification pour le candidat (trouver son compte utilisateur via email)
    try {
      const { rows: candRows2 } = await dbQuery('SELECT email FROM candidates WHERE id = ?', [data.candidateId]);
      if (candRows2.length > 0) {
        const candEmail = (candRows2[0] as any).email;
        const { rows: userRows2 } = await dbQuery("SELECT id FROM users WHERE email = ? AND role = 'CANDIDATE'", [candEmail]);
        if (userRows2.length > 0) {
          const candidateUserId = (userRows2[0] as any).id;
          if (data.decision === 'APPROUVE') {
            await createNotification(
              'APPLICATION_RESPONSE',
              '🎉 Félicitations ! Votre candidature a été acceptée',
              `Bonne nouvelle ! Votre candidature pour le poste a été approuvée. L'équipe RH vous contactera prochainement pour les prochaines étapes.`,
              candidateUserId, data.candidateId, 'CANDIDATE'
            );
          } else {
            await createNotification(
              'APPLICATION_RESPONSE',
              '📋 Mise à jour de votre candidature',
              `Nous vous remercions pour votre intérêt. Après examen, votre candidature n'a pas été retenue pour ce poste.${data.comments ? ' Commentaire : ' + data.comments : ''} Nous vous souhaitons bonne continuation.`,
              candidateUserId, data.candidateId, 'CANDIDATE'
            );
          }
          console.log(`[Notification] 📬 Candidat notifié de la décision : ${data.candidateName}`);
        }
      }
    } catch (err) {
      console.error('[Notification] Erreur notif candidat (approval):', err);
    }

    // === AUTO-GÉNÉRATION : Demande d'approbation RH (uniquement si APPROUVÉ) ===
    try {
      if (data.decision !== 'APPROUVE') {
        return;
      }

      // Récupérer infos candidat + dernière évaluation
      const { rows: candRows } = await dbQuery('SELECT * FROM candidates WHERE id = ?', [data.candidateId]);
      const { rows: evalRows } = await dbQuery(
        'SELECT overall_score, recommendation FROM evaluations WHERE candidate_id = ? ORDER BY created_at DESC LIMIT 1',
        [data.candidateId]
      );
      const { rows: userRows } = await dbQuery('SELECT first_name, last_name FROM users WHERE id = ?', [data.decidedBy]);

      const candidate = candRows[0] as any;
      const lastEval = evalRows[0] as any;
      const decider = userRows[0] as any;

      skoraEvents.emitAsync(EVENTS.DOCUMENT_REQUESTED, {
        type: 'approbation_rh',
        entityId: data.candidateId,
        entityType: 'CANDIDATE',
        data: {
          approvalId: data.approvalId,
          candidateName: data.candidateName,
          candidatePosition: candidate?.position || 'Non spécifié',
          candidateEmail: candidate?.email || 'N/A',
          evalScore: lastEval?.overall_score,
          lastRecommendation: lastEval?.recommendation,
          decision: data.decision,
          comments: data.comments,
          decidedByName: decider ? `${decider.first_name} ${decider.last_name}` : 'N/A',
        },
      });
      console.log(`[Approval] 📄 Demande d'approbation d'embauche générée pour ${data.candidateName}`);
    } catch (err) {
      console.error(`[Approval] ❌ Erreur génération doc approbation :`, err);
    }
  });
});


