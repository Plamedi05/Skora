import { Router, Request, Response } from 'express';
import { authenticateToken } from '../../middlewares/auth';
import { skoraEvents, EVENTS } from '../../events/eventBus';
import { query } from '../../config/db';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

// GET /employees — Liste tous les employés
router.get('/', authenticateToken, async (_req: Request, res: Response) => {
  try {
    const { rows } = await query('SELECT * FROM employees ORDER BY created_at DESC');
    const employees = rows.map((r: any) => ({
      id: r.id,
      firstName: r.first_name,
      lastName: r.last_name,
      email: r.email,
      department: r.department,
      position: r.position,
      startDate: r.start_date,
      status: r.status,
      createdAt: r.created_at,
    }));
    res.json(employees);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur lors de la récupération des employés.' });
  }
});

// GET /employees/:id
router.get('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { rows } = await query('SELECT * FROM employees WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Employé introuvable.' });
    }
    const r = rows[0] as any;
    res.json({
      id: r.id,
      firstName: r.first_name,
      lastName: r.last_name,
      email: r.email,
      department: r.department,
      position: r.position,
      startDate: r.start_date,
      status: r.status,
      createdAt: r.created_at,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// POST /employees — Créer un employé
router.post('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { firstName, lastName, email, department, position, startDate } = req.body;

    if (!firstName || !lastName || !email) {
      return res.status(400).json({ error: 'Prénom, nom et email obligatoires.' });
    }

    const employeeId = uuidv4();

    await query(
      `INSERT INTO employees (id, first_name, last_name, email, department, position, start_date, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [employeeId, firstName, lastName, email, department || 'Non assigné', position || 'Non spécifié', startDate || new Date().toISOString().split('T')[0], 'ACTIF']
    );

    const employeeData = { id: employeeId, firstName, lastName, email, department, position, status: 'ACTIF' };

    // Event-driven
    skoraEvents.emitAsync(EVENTS.EMPLOYEE_CREATED, employeeData);

    res.status(201).json({
      message: 'Employé créé avec succès.',
      data: employeeData,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur lors de la création.' });
  }
});

// PUT /employees/:id — Modifier un employé
router.put('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { firstName, lastName, email, department, position, status } = req.body;
    const { rows } = await query('SELECT id FROM employees WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Employé introuvable.' });
    }

    await query(
      `UPDATE employees SET first_name = ?, last_name = ?, email = ?, department = ?, position = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [firstName, lastName, email, department, position, status || 'ACTIF', req.params.id]
    );

    skoraEvents.emitAsync(EVENTS.EMPLOYEE_UPDATED, { employeeId: req.params.id });

    res.json({ message: 'Employé mis à jour.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// DELETE /employees/:id
router.delete('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { rows } = await query('SELECT id FROM employees WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Employé introuvable.' });
    }
    await query('DELETE FROM employees WHERE id = ?', [req.params.id]);
    res.json({ message: 'Employé supprimé.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

export default router;
