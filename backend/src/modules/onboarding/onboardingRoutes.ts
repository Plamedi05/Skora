import { Router, Request, Response } from 'express';
import { authenticateToken } from '../../middlewares/auth';
import { skoraEvents, EVENTS } from '../../events/eventBus';
import { query } from '../../config/db';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

const DEFAULT_ONBOARDING_TASKS = [
  { key: 'contract', label: 'Signature du contrat', done: false },
  { key: 'it_setup', label: 'Configuration IT (email, accès)', done: false },
  { key: 'badge', label: 'Badge & accès locaux', done: false },
  { key: 'team_intro', label: 'Présentation à l\'équipe', done: false },
  { key: 'training', label: 'Formation initiale', done: false },
  { key: 'mentor', label: 'Attribution d\'un mentor', done: false },
  { key: 'first_review', label: 'Premier point de suivi', done: false },
];

const ensureOnboardingForHiredCandidates = async () => {
  const { rows: hiredRows } = await query(
    `SELECT c.id as candidate_id, c.first_name, c.last_name, c.email, c.position,
            e.id as employee_id
     FROM candidates c
     LEFT JOIN employees e ON e.email = c.email
     WHERE c.status = 'EMBAUCHE'`
  );

  for (const row of hiredRows as any[]) {
    let employeeId = row.employee_id as string | null;

    if (!employeeId) {
      employeeId = uuidv4();
      await query(
        'INSERT INTO employees (id, first_name, last_name, email, position, start_date, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          employeeId,
          row.first_name,
          row.last_name,
          row.email,
          row.position || 'Non spécifié',
          new Date().toISOString().split('T')[0],
          'ACTIF',
        ]
      );
    }

    const { rows: existingOnb } = await query(
      'SELECT id FROM onboardings WHERE candidate_id = ? OR employee_id = ? LIMIT 1',
      [row.candidate_id, employeeId]
    );

    if (existingOnb.length === 0) {
      await query(
        'INSERT INTO onboardings (id, employee_id, candidate_id, status, start_date, tasks, progress) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          uuidv4(),
          employeeId,
          row.candidate_id,
          'EN_COURS',
          new Date().toISOString().split('T')[0],
          JSON.stringify(DEFAULT_ONBOARDING_TASKS),
          0,
        ]
      );
    }
  }

  // Backfill aussi pour les employés déjà créés hors workflow d'approbation
  const { rows: employeeRows } = await query(
    `SELECT e.id as employee_id
     FROM employees e
     LEFT JOIN onboardings o ON o.employee_id = e.id
     WHERE o.id IS NULL AND e.status = 'ACTIF'`
  );

  for (const row of employeeRows as any[]) {
    await query(
      'INSERT INTO onboardings (id, employee_id, candidate_id, status, start_date, tasks, progress) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        uuidv4(),
        row.employee_id,
        null,
        'EN_COURS',
        new Date().toISOString().split('T')[0],
        JSON.stringify(DEFAULT_ONBOARDING_TASKS),
        0,
      ]
    );
  }
};

const mapOnboarding = (r: any) => ({
  id: r.id,
  employeeId: r.employee_id,
  candidateId: r.candidate_id,
  candidateName: r.candidate_name,
  employeeName: r.employee_name,
  employeePosition: r.employee_position,
  employeeDepartment: r.employee_department,
  status: r.status,
  startDate: r.start_date,
  endDate: r.end_date,
  tasks: JSON.parse(r.tasks || '[]'),
  progress: r.progress,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

// GET /onboarding — all onboardings
router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    await ensureOnboardingForHiredCandidates();

    const { status } = req.query;
    let sql = `
      SELECT o.*,
        e.first_name || ' ' || e.last_name as employee_name,
        e.position as employee_position,
        e.department as employee_department,
        c.first_name || ' ' || c.last_name as candidate_name
      FROM onboardings o
      LEFT JOIN employees e ON o.employee_id = e.id
      LEFT JOIN candidates c ON o.candidate_id = c.id
      WHERE 1=1
    `;
    const params: any[] = [];
    if (status) {
      sql += ' AND o.status = ?';
      params.push(status);
    }
    sql += ' ORDER BY o.created_at DESC';
    const { rows } = await query(sql, params);
    res.json(rows.map(mapOnboarding));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// GET /onboarding/stats
router.get('/stats', authenticateToken, async (_req: Request, res: Response) => {
  try {
    const { rows: totalR } = await query('SELECT COUNT(*) as count FROM onboardings');
    const { rows: enCoursR } = await query("SELECT COUNT(*) as count FROM onboardings WHERE status = 'EN_COURS'");
    const { rows: termineR } = await query("SELECT COUNT(*) as count FROM onboardings WHERE status = 'TERMINE'");
    const { rows: avgR } = await query('SELECT AVG(progress) as avg FROM onboardings');

    res.json({
      total: (totalR[0] as any).count,
      enCours: (enCoursR[0] as any).count,
      termine: (termineR[0] as any).count,
      avgProgress: Math.round((avgR[0] as any).avg || 0),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur stats.' });
  }
});

// GET /onboarding/:id
router.get('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { rows } = await query(
      `SELECT o.*,
        e.first_name || ' ' || e.last_name as employee_name,
        e.position as employee_position,
        e.department as employee_department
      FROM onboardings o
      LEFT JOIN employees e ON o.employee_id = e.id
      WHERE o.id = ?`,
      [req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Onboarding introuvable.' });
    res.json(mapOnboarding(rows[0]));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// POST /onboarding — create manually (auto-creation also done via events)
router.post('/', authenticateToken, async (req: any, res: Response) => {
  try {
    const { employeeId, startDate } = req.body;
    if (!employeeId) return res.status(400).json({ error: 'employeeId obligatoire.' });

    // Check employee exists
    const { rows: empRows } = await query('SELECT id FROM employees WHERE id = ?', [employeeId]);
    if (empRows.length === 0) return res.status(404).json({ error: 'Employé introuvable.' });

    // Check no existing onboarding
    const { rows: existing } = await query("SELECT id FROM onboardings WHERE employee_id = ? AND status = 'EN_COURS'", [employeeId]);
    if (existing.length > 0) return res.status(400).json({ error: 'Un onboarding est déjà en cours pour cet employé.' });

    const id = uuidv4();
    const tasks = JSON.stringify(DEFAULT_ONBOARDING_TASKS);

    await query(
      'INSERT INTO onboardings (id, employee_id, status, start_date, tasks, progress) VALUES (?, ?, ?, ?, ?, ?)',
      [id, employeeId, 'EN_COURS', startDate || new Date().toISOString().split('T')[0], tasks, 0]
    );

    await query(
      'INSERT INTO audit_logs (id, entity_id, entity_type, action, old_value, new_value) VALUES (?, ?, ?, ?, ?, ?)',
      [uuidv4(), employeeId, 'ONBOARDING', 'CREATED', null, 'EN_COURS']
    );

    skoraEvents.emitAsync(EVENTS.ONBOARDING_STARTED, { onboardingId: id, employeeId });

    res.status(201).json({ message: 'Onboarding créé.', data: { id, employeeId } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// PATCH /onboarding/:id/task — toggle a task
router.patch('/:id/task', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { taskKey, done } = req.body;
    if (!taskKey || done === undefined) return res.status(400).json({ error: 'taskKey et done obligatoires.' });

    const { rows } = await query('SELECT * FROM onboardings WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Onboarding introuvable.' });

    const onb = rows[0] as any;
    const tasks = JSON.parse(onb.tasks || '[]');
    const task = tasks.find((t: any) => t.key === taskKey);
    if (!task) return res.status(404).json({ error: 'Tâche introuvable.' });

    task.done = done;
    const doneCount = tasks.filter((t: any) => t.done).length;
    const progress = Math.round((doneCount / tasks.length) * 100);
    const newStatus = progress === 100 ? 'TERMINE' : 'EN_COURS';

    await query(
      'UPDATE onboardings SET tasks = ?, progress = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [JSON.stringify(tasks), progress, newStatus, req.params.id]
    );

    if (progress === 100) {
      skoraEvents.emitAsync(EVENTS.ONBOARDING_COMPLETED, {
        onboardingId: req.params.id,
        employeeId: onb.employee_id,
      });
    }

    res.json({ message: 'Tâche mise à jour.', progress, status: newStatus });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

export default router;
