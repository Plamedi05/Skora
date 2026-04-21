import { Router, Request, Response } from 'express';
import { authenticateToken } from '../../middlewares/auth';
import { skoraEvents, EVENTS } from '../../events/eventBus';
import { query } from '../../config/db';
import { WorkflowEngine, CandidateStatus } from '../workflow/workflowEngine';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

// Helper : transformer une row DB en objet camelCase
const mapCandidate = (r: any) => ({
  id: r.id,
  firstName: r.first_name,
  lastName: r.last_name,
  email: r.email,
  position: r.position,
  status: r.status,
  aiScore: r.ai_score,
  resumeText: r.resume_text,
  notes: r.notes,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

// ============================================================
// GET /candidates — Liste avec filtres optionnels (?status=&search=)
// ============================================================
router.get('/candidates', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { status, search } = req.query;
    let sql = 'SELECT * FROM candidates WHERE 1=1';
    const params: any[] = [];

    if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }

    if (search) {
      sql += ' AND (first_name LIKE ? OR last_name LIKE ? OR email LIKE ? OR position LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term, term, term);
    }

    sql += ' ORDER BY created_at DESC';

    const { rows } = await query(sql, params);
    res.json(rows.map(mapCandidate));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur lors de la récupération des candidats.' });
  }
});

// ============================================================
// GET /candidates/pipeline — Stats du pipeline par statut
// ============================================================
router.get('/pipeline', authenticateToken, async (_req: Request, res: Response) => {
  try {
    const { rows } = await query(
      `SELECT status, COUNT(*) as count FROM candidates GROUP BY status`
    );
    // Renvoyer un objet { NOUVEAU: 3, EN_EVALUATION: 5, ... }
    const pipeline: Record<string, number> = {};
    for (const s of Object.values(CandidateStatus)) {
      pipeline[s] = 0;
    }
    for (const r of rows as any[]) {
      pipeline[r.status] = r.count;
    }
    const total = Object.values(pipeline).reduce((a, b) => a + b, 0);
    res.json({ pipeline, total });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur pipeline.' });
  }
});

// ============================================================
// GET /candidates/:id — Détail d'un candidat + historique audit
// ============================================================
router.get('/candidates/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { rows } = await query('SELECT * FROM candidates WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Candidat introuvable.' });
    }

    // Récupérer l'historique des transitions
    const auditResult = await query(
      `SELECT action, old_value, new_value, created_at FROM audit_logs 
       WHERE entity_id = ? AND entity_type = 'CANDIDATE' ORDER BY created_at DESC`,
      [req.params.id]
    );

    const candidate = mapCandidate(rows[0]);
    res.json({
      ...candidate,
      history: auditResult.rows.map((a: any) => ({
        action: a.action,
        oldValue: a.old_value,
        newValue: a.new_value,
        date: a.created_at,
      })),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// ============================================================
// POST /candidates — Créer un candidat (event-driven, async)
// ============================================================
router.post('/candidates', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { firstName, lastName, email, position, notes } = req.body;

    if (!firstName || !lastName || !email) {
      return res.status(400).json({ error: 'Prénom, nom et email obligatoires.' });
    }

    const candidateId = uuidv4();
    const candidateData = {
      id: candidateId,
      firstName,
      lastName,
      email,
      position: position || 'Non spécifié',
      status: 'NOUVEAU',
      notes: notes || null,
    };

    await query(
      'INSERT INTO candidates (id, first_name, last_name, email, position, status, notes, resume_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [candidateId, firstName, lastName, email, candidateData.position, candidateData.status, candidateData.notes, (req.body.resumeText || null)]
    );

    // Audit log
    await query(
      'INSERT INTO audit_logs (id, entity_id, entity_type, action, old_value, new_value) VALUES (?, ?, ?, ?, ?, ?)',
      [uuidv4(), candidateId, 'CANDIDATE', 'CREATED', null, 'NOUVEAU']
    );

    // Event-driven : fire-and-forget — l'IA analysera en arrière-plan
    skoraEvents.emitAsync(EVENTS.CANDIDATE_CREATED, candidateData);

    res.status(201).json({
      message: "Candidat créé. L'analyse IA est lancée en arrière-plan.",
      data: candidateData,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur lors de la création du candidat.' });
  }
});

// ============================================================
// PUT /candidates/:id — Mise à jour complète d'un candidat
// ============================================================
router.put('/candidates/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { firstName, lastName, email, position, notes } = req.body;
    const { rows } = await query('SELECT * FROM candidates WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Candidat introuvable.' });
    }

    await query(
      `UPDATE candidates SET first_name = ?, last_name = ?, email = ?, position = ?, notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [firstName, lastName, email, position, notes || null, req.params.id]
    );

    // Audit log
    await query(
      'INSERT INTO audit_logs (id, entity_id, entity_type, action, old_value, new_value) VALUES (?, ?, ?, ?, ?, ?)',
      [uuidv4(), req.params.id, 'CANDIDATE', 'UPDATED', null, 'Informations modifiées']
    );

    // Événement
    skoraEvents.emitAsync(EVENTS.CANDIDATE_STATUS_CHANGED, {
      candidateId: req.params.id,
      action: 'UPDATED',
    });

    res.json({ message: 'Candidat mis à jour.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// ============================================================
// PATCH /candidates/:id/status — Transition workflow (pipeline)
// ============================================================
router.patch('/candidates/:id/status', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { status } = req.body;
    if (!status || !Object.values(CandidateStatus).includes(status)) {
      return res.status(400).json({
        error: 'Statut invalide.',
        validStatuses: Object.values(CandidateStatus),
      });
    }

    const oldCandidate = await query('SELECT status FROM candidates WHERE id = ?', [req.params.id]);
    if (oldCandidate.rows.length === 0) {
      return res.status(404).json({ error: 'Candidat introuvable.' });
    }

    await WorkflowEngine.transitionCandidate(req.params.id, status as CandidateStatus);

    // Événement avec ancien et nouveau statut
    skoraEvents.emitAsync(EVENTS.CANDIDATE_STATUS_CHANGED, {
      candidateId: req.params.id,
      oldStatus: (oldCandidate.rows[0] as any).status,
      newStatus: status,
    });

    res.json({
      message: `Statut mis à jour vers ${status}.`,
      candidateId: req.params.id,
      newStatus: status,
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// ============================================================
// GET /candidates/:id/transitions — Transitions disponibles
// ============================================================
router.get('/candidates/:id/transitions', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { rows } = await query('SELECT status FROM candidates WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Candidat introuvable.' });
    }
    const current = (rows[0] as any).status as CandidateStatus;
    const transitions = WorkflowEngine.getAllowedTransitions(current);
    res.json({ currentStatus: current, allowedTransitions: transitions });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// ============================================================
// DELETE /candidates/:id
// ============================================================
router.delete('/candidates/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { rows } = await query('SELECT id FROM candidates WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Candidat introuvable.' });
    }

    await query('DELETE FROM candidates WHERE id = ?', [req.params.id]);

    await query(
      'INSERT INTO audit_logs (id, entity_id, entity_type, action, old_value, new_value) VALUES (?, ?, ?, ?, ?, ?)',
      [uuidv4(), req.params.id, 'CANDIDATE', 'DELETED', null, null]
    );

    skoraEvents.emitAsync(EVENTS.CANDIDATE_DELETED, { candidateId: req.params.id });

    res.json({ message: 'Candidat supprimé.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

export default router;
