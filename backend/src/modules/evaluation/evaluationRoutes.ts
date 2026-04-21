import { Router, Request, Response } from 'express';
import { authenticateToken } from '../../middlewares/auth';
import { skoraEvents, EVENTS } from '../../events/eventBus';
import { query } from '../../config/db';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

// ---- Types ----
interface EvaluationCriteria {
  name: string;
  score: number; // 0-5
  comment?: string;
}

const mapEvaluation = (r: any) => ({
  id: r.id,
  candidateId: r.candidate_id,
  evaluatorId: r.evaluator_id,
  evaluatorName: r.evaluator_name,
  criteriaScores: JSON.parse(r.criteria_scores || '[]'),
  overallScore: r.overall_score,
  feedback: r.feedback,
  recommendation: r.recommendation,
  createdAt: r.created_at,
});

// ---- GET /evaluations — toutes les évaluations (optionnel ?candidateId=) ----
router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { candidateId } = req.query;
    let sql = `
      SELECT e.*, u.first_name || ' ' || u.last_name as evaluator_name
      FROM evaluations e
      LEFT JOIN users u ON e.evaluator_id = u.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (candidateId) {
      sql += ' AND e.candidate_id = ?';
      params.push(candidateId);
    }

    sql += ' ORDER BY e.created_at DESC';

    const { rows } = await query(sql, params);
    res.json(rows.map(mapEvaluation));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur lors de la récupération des évaluations.' });
  }
});

// ---- GET /evaluations/summary — stats globales ----
router.get('/summary', authenticateToken, async (_req: Request, res: Response) => {
  try {
    const { rows: total } = await query('SELECT COUNT(*) as count FROM evaluations');
    const { rows: avgRow } = await query('SELECT AVG(overall_score) as avg FROM evaluations');
    const { rows: recRows } = await query(
      `SELECT recommendation, COUNT(*) as count FROM evaluations GROUP BY recommendation`
    );

    const recommendations: Record<string, number> = { EMBAUCHER: 0, A_REVOIR: 0, REJETER: 0 };
    for (const r of recRows as any[]) {
      recommendations[r.recommendation] = r.count;
    }

    res.json({
      totalEvaluations: (total[0] as any).count,
      averageScore: Math.round(((avgRow[0] as any).avg || 0) * 10) / 10,
      recommendations,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur stats.' });
  }
});

// ---- GET /evaluations/candidate/:candidateId — évaluations d'un candidat ----
router.get('/candidate/:candidateId', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { rows } = await query(
      `SELECT e.*, u.first_name || ' ' || u.last_name as evaluator_name
       FROM evaluations e
       LEFT JOIN users u ON e.evaluator_id = u.id
       WHERE e.candidate_id = ?
       ORDER BY e.created_at DESC`,
      [req.params.candidateId]
    );
    res.json(rows.map(mapEvaluation));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// ---- POST /evaluations — soumettre une évaluation ----
router.post('/', authenticateToken, async (req: any, res: Response) => {
  try {
    const { candidateId, criteriaScores, feedback, recommendation } = req.body;

    if (!candidateId || !criteriaScores || !Array.isArray(criteriaScores) || criteriaScores.length === 0) {
      return res.status(400).json({ error: 'candidateId et criteriaScores (tableau) sont obligatoires.' });
    }

    const validRecommendations = ['EMBAUCHER', 'A_REVOIR', 'REJETER'];
    if (recommendation && !validRecommendations.includes(recommendation)) {
      return res.status(400).json({ error: 'Recommandation invalide.', valid: validRecommendations });
    }

    // Validate scores are 0-5
    for (const c of criteriaScores) {
      if (typeof c.score !== 'number' || c.score < 0 || c.score > 5) {
        return res.status(400).json({ error: `Score invalide pour "${c.name}". Doit être entre 0 et 5.` });
      }
    }

    // Check candidate exists
    const { rows: candRows } = await query('SELECT id, first_name, last_name, status FROM candidates WHERE id = ?', [candidateId]);
    if (candRows.length === 0) {
      return res.status(404).json({ error: 'Candidat introuvable.' });
    }

    // Calculate overall score (average)
    const overallScore = Math.round(
      (criteriaScores.reduce((sum: number, c: EvaluationCriteria) => sum + c.score, 0) / criteriaScores.length) * 10
    ) / 10;

    const evalId = uuidv4();
    const evaluatorId = req.user.userId;

    await query(
      `INSERT INTO evaluations (id, candidate_id, evaluator_id, criteria_scores, overall_score, feedback, recommendation)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [evalId, candidateId, evaluatorId, JSON.stringify(criteriaScores), overallScore, feedback || null, recommendation || 'A_REVOIR']
    );

    // Audit log
    await query(
      'INSERT INTO audit_logs (id, entity_id, entity_type, action, old_value, new_value) VALUES (?, ?, ?, ?, ?, ?)',
      [uuidv4(), candidateId, 'EVALUATION', 'CREATED', null, `Score: ${overallScore}/5 — ${recommendation || 'A_REVOIR'}`]
    );

    // Update candidate ai_score with latest evaluation score (mapped to 0-100)
    const scorePercent = Math.round((overallScore / 5) * 100);
    await query('UPDATE candidates SET ai_score = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [scorePercent, candidateId]);

    const candidate = candRows[0] as any;

    // Emit event
    skoraEvents.emitAsync(EVENTS.EVALUATION_SUBMITTED, {
      evaluationId: evalId,
      candidateId,
      candidateName: `${candidate.first_name} ${candidate.last_name}`,
      evaluatorId,
      overallScore,
      recommendation: recommendation || 'A_REVOIR',
      feedback,
    });

    res.status(201).json({
      message: 'Évaluation soumise avec succès.',
      data: {
        id: evalId,
        candidateId,
        overallScore,
        recommendation: recommendation || 'A_REVOIR',
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur lors de la soumission de l\'évaluation.' });
  }
});

// ---- DELETE /evaluations/:id ----
router.delete('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { rows } = await query('SELECT id, candidate_id FROM evaluations WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Évaluation introuvable.' });
    }

    await query('DELETE FROM evaluations WHERE id = ?', [req.params.id]);

    await query(
      'INSERT INTO audit_logs (id, entity_id, entity_type, action, old_value, new_value) VALUES (?, ?, ?, ?, ?, ?)',
      [uuidv4(), (rows[0] as any).candidate_id, 'EVALUATION', 'DELETED', req.params.id, null]
    );

    res.json({ message: 'Évaluation supprimée.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

export default router;
