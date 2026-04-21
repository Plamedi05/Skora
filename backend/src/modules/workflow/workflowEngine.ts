import { query } from '../../config/db';
import { v4 as uuidv4 } from 'uuid';
import { skoraEvents } from '../../events/eventBus';

export enum CandidateStatus {
  NOUVEAU = 'NOUVEAU',
  EN_EVALUATION = 'EN_EVALUATION',    // Scoring IA
  PRE_QUALIFIE = 'PRE_QUALIFIE',      // Validé par Chatbot/IA
  EN_ATTENTE_VALIDATION = 'EN_ATTENTE_VALIDATION', // Décision RH
  EMBAUCHE = 'EMBAUCHE',
  REJETE = 'REJETE'
}

// Matrice des transitions autorisées (Machine à états finis)
const allowedTransitions: Record<CandidateStatus, CandidateStatus[]> = {
  [CandidateStatus.NOUVEAU]: [CandidateStatus.EN_EVALUATION, CandidateStatus.REJETE],
  [CandidateStatus.EN_EVALUATION]: [CandidateStatus.PRE_QUALIFIE, CandidateStatus.REJETE],
  [CandidateStatus.PRE_QUALIFIE]: [CandidateStatus.EN_ATTENTE_VALIDATION, CandidateStatus.REJETE],
  [CandidateStatus.EN_ATTENTE_VALIDATION]: [CandidateStatus.EMBAUCHE, CandidateStatus.REJETE],
  [CandidateStatus.EMBAUCHE]: [],
  [CandidateStatus.REJETE]: []
};

export const WorkflowEngine = {

  // Retourne les transitions possibles depuis un statut donné
  getAllowedTransitions(currentStatus: CandidateStatus): CandidateStatus[] {
    return allowedTransitions[currentStatus] || [];
  },
  
  async transitionCandidate(candidateId: string, targetStatus: CandidateStatus, actionBy: string = 'SYSTEM'): Promise<boolean> {
    try {
      // 1. Récupérer l'état actuel
      const { rows } = await query('SELECT status FROM candidates WHERE id = ?', [candidateId]);
      if (rows.length === 0) {
        throw new Error(`Candidat avec ID ${candidateId} introuvable.`);
      }

      const currentStatus = rows[0].status as CandidateStatus;

      // 2. Vérifier la validité de la transition
      const possibleNextStates = allowedTransitions[currentStatus];
      if (!possibleNextStates.includes(targetStatus)) {
        throw new Error(`Transition invalide : Impossible de passer de ${currentStatus} à ${targetStatus}.`);
      }

      // 3. Effectuer la transition en DB
      await query('UPDATE candidates SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [targetStatus, candidateId]);

      // 4. Tracker la transition (Audit Log)
      await query(
        'INSERT INTO audit_logs (id, entity_id, entity_type, action, old_value, new_value) VALUES (?, ?, ?, ?, ?, ?)',
        [uuidv4(), candidateId, 'CANDIDATE', 'STATUS_CHANGE', currentStatus, targetStatus]
      );

      console.log(`[Workflow Engine] Succès : Candidat ${candidateId} a transité vers [${targetStatus}]`);

      // 5. Émettre l'événement pour la suite des processus asynchrones
      skoraEvents.emit(`WORKFLOW_TRANSITION_${targetStatus}`, { candidateId, oldStatus: currentStatus, newStatus: targetStatus });

      return true;
    } catch (error: any) {
      console.error(`[Workflow Engine] Échec de la transition :`, error.message);
      throw error;
    }
  }
};
