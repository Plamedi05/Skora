import { Router, Request, Response } from 'express';
import { authenticateToken } from '../../middlewares/auth';
import { skoraEvents, EVENTS } from '../../events/eventBus';
import { query } from '../../config/db';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

const RISK_FACTORS = [
  'Ancienneté < 6 mois',
  'Absence répétée',
  'Score satisfaction bas',
  'Pas de promotion depuis 2 ans',
  'Surcharge de travail',
  'Conflit équipe détecté',
];

const mapRisk = (r: any) => ({
  id: r.id,
  employeeId: r.employee_id,
  employeeName: r.employee_name,
  employeePosition: r.employee_position,
  employeeDepartment: r.employee_department,
  riskLevel: r.risk_level,
  riskScore: r.risk_score,
  factors: JSON.parse(r.factors || '[]'),
  alertSent: !!r.alert_sent,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

// GET /turnover — all risks
router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { level } = req.query;
    let sql = `
      SELECT t.*,
        e.first_name || ' ' || e.last_name as employee_name,
        e.position as employee_position,
        e.department as employee_department
      FROM turnover_risks t
      LEFT JOIN employees e ON t.employee_id = e.id
      WHERE 1=1
    `;
    const params: any[] = [];
    if (level) {
      sql += ' AND t.risk_level = ?';
      params.push(level);
    }
    sql += ' ORDER BY t.risk_score DESC';
    const { rows } = await query(sql, params);
    res.json(rows.map(mapRisk));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// GET /turnover/stats
router.get('/stats', authenticateToken, async (_req: Request, res: Response) => {
  try {
    const { rows: totalR } = await query('SELECT COUNT(*) as count FROM turnover_risks');
    const { rows: highR } = await query("SELECT COUNT(*) as count FROM turnover_risks WHERE risk_level = 'HIGH'");
    const { rows: medR } = await query("SELECT COUNT(*) as count FROM turnover_risks WHERE risk_level = 'MEDIUM'");
    const { rows: lowR } = await query("SELECT COUNT(*) as count FROM turnover_risks WHERE risk_level = 'LOW'");
    const { rows: alertR } = await query('SELECT COUNT(*) as count FROM turnover_risks WHERE alert_sent = 1');

    res.json({
      total: (totalR[0] as any).count,
      high: (highR[0] as any).count,
      medium: (medR[0] as any).count,
      low: (lowR[0] as any).count,
      alertsSent: (alertR[0] as any).count,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur stats.' });
  }
});

// POST /turnover/analyze — run risk analysis for all employees
router.post('/analyze', authenticateToken, async (_req: Request, res: Response) => {
  try {
    const { rows: employees } = await query('SELECT * FROM employees WHERE status = ?', ['ACTIF']);

    let created = 0;
    for (const emp of employees as any[]) {
      // Check if already analyzed recently
      const { rows: existing } = await query(
        'SELECT id FROM turnover_risks WHERE employee_id = ?', [emp.id]
      );

      // Simulate AI risk detection
      const numFactors = Math.floor(Math.random() * 4);
      const selectedFactors: string[] = [];
      const shuffled = [...RISK_FACTORS].sort(() => 0.5 - Math.random());
      for (let i = 0; i < numFactors; i++) selectedFactors.push(shuffled[i]);

      const riskScore = Math.min(100, numFactors * 25 + Math.floor(Math.random() * 15));
      const riskLevel = riskScore >= 70 ? 'HIGH' : riskScore >= 40 ? 'MEDIUM' : 'LOW';

      if (existing.length > 0) {
        // Update existing
        await query(
          'UPDATE turnover_risks SET risk_level = ?, risk_score = ?, factors = ?, updated_at = CURRENT_TIMESTAMP WHERE employee_id = ?',
          [riskLevel, riskScore, JSON.stringify(selectedFactors), emp.id]
        );
      } else {
        const id = uuidv4();
        await query(
          'INSERT INTO turnover_risks (id, employee_id, risk_level, risk_score, factors) VALUES (?, ?, ?, ?, ?)',
          [id, emp.id, riskLevel, riskScore, JSON.stringify(selectedFactors)]
        );
        created++;
      }

      // Auto-alert for high risk
      if (riskLevel === 'HIGH') {
        skoraEvents.emitAsync(EVENTS.TURNOVER_RISK_HIGH, {
          employeeId: emp.id,
          employeeName: `${emp.first_name} ${emp.last_name}`,
          riskScore,
          factors: selectedFactors,
        });

        await query(
          'UPDATE turnover_risks SET alert_sent = 1 WHERE employee_id = ?', [emp.id]
        );
      }
    }

    res.json({
      message: `Analyse terminée. ${employees.length} employés analysés, ${created} nouveaux profils créés.`,
      analyzed: employees.length,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur analyse.' });
  }
});

// DELETE /turnover/:id
router.delete('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { rows } = await query('SELECT id FROM turnover_risks WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Risque introuvable.' });
    await query('DELETE FROM turnover_risks WHERE id = ?', [req.params.id]);
    res.json({ message: 'Risque supprimé.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

export default router;
