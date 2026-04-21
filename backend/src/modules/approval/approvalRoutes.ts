import { Router, Request, Response } from 'express';
import { authenticateToken } from '../../middlewares/auth';
import { skoraEvents, EVENTS } from '../../events/eventBus';
import { query } from '../../config/db';
import { WorkflowEngine, CandidateStatus } from '../workflow/workflowEngine';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

const mapApproval = (r: any) => ({
  id: r.id,
  candidateId: r.candidate_id,
  decision: r.decision,
  decidedBy: r.decided_by,
  decidedByName: r.decided_by_name,
  candidateName: r.candidate_name,
  candidatePosition: r.candidate_position,
  candidateStatus: r.candidate_status,
  comments: r.comments,
  createdAt: r.created_at,
});

// GET /approvals — all decisions (optionnel ?decision=APPROUVE|REJETE)
router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { decision } = req.query;
    let sql = `
      SELECT a.*,
        u.first_name || ' ' || u.last_name as decided_by_name,
        c.first_name || ' ' || c.last_name as candidate_name,
        c.position as candidate_position,
        c.status as candidate_status
      FROM approvals a
      LEFT JOIN users u ON a.decided_by = u.id
      LEFT JOIN candidates c ON a.candidate_id = c.id
      WHERE 1=1
    `;
    const params: any[] = [];
    if (decision) {
      sql += ' AND a.decision = ?';
      params.push(decision);
    }
    sql += ' ORDER BY a.created_at DESC';
    const { rows } = await query(sql, params);
    res.json(rows.map(mapApproval));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// GET /approvals/pending — candidates en attente de validation
router.get('/pending', authenticateToken, async (_req: Request, res: Response) => {
  try {
    const { rows } = await query(
      `SELECT c.*, 
        (SELECT COUNT(*) FROM evaluations WHERE candidate_id = c.id) as eval_count,
        (SELECT AVG(overall_score) FROM evaluations WHERE candidate_id = c.id) as avg_score,
        (SELECT recommendation FROM evaluations WHERE candidate_id = c.id ORDER BY created_at DESC LIMIT 1) as last_recommendation
      FROM candidates c
      WHERE c.status = ?
      ORDER BY c.updated_at DESC`,
      [CandidateStatus.EN_ATTENTE_VALIDATION]
    );
    res.json(rows.map((r: any) => ({
      id: r.id,
      firstName: r.first_name,
      lastName: r.last_name,
      email: r.email,
      position: r.position,
      status: r.status,
      aiScore: r.ai_score,
      evalCount: r.eval_count,
      avgScore: r.avg_score ? Math.round(r.avg_score * 10) / 10 : null,
      lastRecommendation: r.last_recommendation,
      createdAt: r.created_at,
    })));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// GET /approvals/stats
router.get('/stats', authenticateToken, async (_req: Request, res: Response) => {
  try {
    const { rows: pending } = await query(
      'SELECT COUNT(*) as count FROM candidates WHERE status = ?',
      [CandidateStatus.EN_ATTENTE_VALIDATION]
    );
    const { rows: approved } = await query(
      "SELECT COUNT(*) as count FROM approvals WHERE decision = 'APPROUVE'"
    );
    const { rows: rejected } = await query(
      "SELECT COUNT(*) as count FROM approvals WHERE decision = 'REJETE'"
    );
    const { rows: total } = await query('SELECT COUNT(*) as count FROM approvals');

    res.json({
      pending: (pending[0] as any).count,
      approved: (approved[0] as any).count,
      rejected: (rejected[0] as any).count,
      total: (total[0] as any).count,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur stats.' });
  }
});

// POST /approvals — décision RH (APPROUVE ou REJETE)
router.post('/', authenticateToken, async (req: any, res: Response) => {
  try {
    const { candidateId, decision, comments } = req.body;

    if (!candidateId || !decision) {
      return res.status(400).json({ error: 'candidateId et decision sont obligatoires.' });
    }

    if (!['APPROUVE', 'REJETE'].includes(decision)) {
      return res.status(400).json({ error: 'Decision invalide. APPROUVE ou REJETE.' });
    }

    // Check candidate exists and is EN_ATTENTE_VALIDATION
    const { rows: candRows } = await query('SELECT * FROM candidates WHERE id = ?', [candidateId]);
    if (candRows.length === 0) {
      return res.status(404).json({ error: 'Candidat introuvable.' });
    }

    const candidate = candRows[0] as any;
    if (candidate.status !== CandidateStatus.EN_ATTENTE_VALIDATION) {
      return res.status(400).json({
        error: `Le candidat doit être en ${CandidateStatus.EN_ATTENTE_VALIDATION}. Statut actuel: ${candidate.status}`,
      });
    }

    const approvalId = uuidv4();
    const decidedBy = req.user.userId;

    await query(
      'INSERT INTO approvals (id, candidate_id, decision, decided_by, comments) VALUES (?, ?, ?, ?, ?)',
      [approvalId, candidateId, decision, decidedBy, comments || null]
    );

    // Transition workflow
    const targetStatus = decision === 'APPROUVE' ? CandidateStatus.EMBAUCHE : CandidateStatus.REJETE;
    await WorkflowEngine.transitionCandidate(candidateId, targetStatus, decidedBy);

    // Audit log
    await query(
      'INSERT INTO audit_logs (id, entity_id, entity_type, action, old_value, new_value) VALUES (?, ?, ?, ?, ?, ?)',
      [uuidv4(), candidateId, 'APPROVAL', 'DECISION', CandidateStatus.EN_ATTENTE_VALIDATION, `${decision} → ${targetStatus}`]
    );

    // Emit events
    skoraEvents.emitAsync(EVENTS.APPROVAL_DECIDED, {
      approvalId,
      candidateId,
      candidateName: `${candidate.first_name} ${candidate.last_name}`,
      decision,
      decidedBy,
      comments,
    });

    if (decision === 'APPROUVE') {
      // Emit for onboarding creation
      skoraEvents.emitAsync(EVENTS.CANDIDATE_APPROVED, {
        candidateId,
        firstName: candidate.first_name,
        lastName: candidate.last_name,
        email: candidate.email,
        position: candidate.position,
      });
    }

    res.status(201).json({
      message: `Candidat ${decision === 'APPROUVE' ? 'approuvé' : 'rejeté'} avec succès.`,
      data: { id: approvalId, candidateId, decision, targetStatus },
    });
  } catch (error: any) {
    console.error(error);
    res.status(500).json({ error: error.message || 'Erreur serveur.' });
  }
});

export default router;
