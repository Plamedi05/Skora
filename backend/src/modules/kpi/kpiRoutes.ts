import { Router, Request, Response } from 'express';
import { authenticateToken } from '../../middlewares/auth';
import { query } from '../../config/db';

const router = Router();

// GET /kpis — KPIs dynamiques calculés depuis la base de données
router.get('/', authenticateToken, async (_req: Request, res: Response) => {
  try {
    const totalResult = await query('SELECT COUNT(*) as count FROM candidates');
    const hiredResult = await query("SELECT COUNT(*) as count FROM candidates WHERE status = 'EMBAUCHE'");
    const rejectedResult = await query("SELECT COUNT(*) as count FROM candidates WHERE status = 'REJETE'");
    const avgScoreResult = await query('SELECT AVG(ai_score) as avg FROM candidates WHERE ai_score IS NOT NULL');
    const employeeCount = await query('SELECT COUNT(*) as count FROM employees');
    const documentCount = await query('SELECT COUNT(*) as count FROM documents');

    const total = totalResult.rows[0]?.count || 0;
    const hired = hiredResult.rows[0]?.count || 0;
    const rejected = rejectedResult.rows[0]?.count || 0;
    const avgScore = avgScoreResult.rows[0]?.avg || 0;
    const conversionRate = total > 0 ? ((hired / total) * 100) : 0;

    res.json({
      totalCandidates: total,
      hired,
      rejected,
      conversionRate: Math.round(conversionRate * 100) / 100,
      avgScore: Math.round((avgScore / 20) * 5 * 100) / 100, // Score sur 5
      totalEmployees: employeeCount.rows[0]?.count || 0,
      totalDocuments: documentCount.rows[0]?.count || 0,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur lors du calcul des KPIs.' });
  }
});

export default router;
