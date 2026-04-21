import { Router, Request, Response } from 'express';
import { authenticateToken } from '../../middlewares/auth';
import { query } from '../../config/db';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

const mapNotification = (r: any) => ({
  id: r.id,
  userId: r.user_id,
  type: r.type,
  title: r.title,
  message: r.message,
  isRead: !!r.is_read,
  entityId: r.entity_id,
  entityType: r.entity_type,
  createdAt: r.created_at,
});

// GET /notifications — current user's notifications
router.get('/', authenticateToken, async (req: any, res: Response) => {
  try {
    const userId = req.user.userId;
    const { unreadOnly } = req.query;

    let sql = 'SELECT * FROM notifications WHERE (user_id = ? OR user_id IS NULL)';
    const params: any[] = [userId];

    if (unreadOnly === 'true') {
      sql += ' AND is_read = 0';
    }

    sql += ' ORDER BY created_at DESC LIMIT 50';

    const { rows } = await query(sql, params);
    res.json(rows.map(mapNotification));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// GET /notifications/count — unread count
router.get('/count', authenticateToken, async (req: any, res: Response) => {
  try {
    const userId = req.user.userId;
    const { rows } = await query(
      'SELECT COUNT(*) as count FROM notifications WHERE (user_id = ? OR user_id IS NULL) AND is_read = 0',
      [userId]
    );
    res.json({ unread: (rows[0] as any).count });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// PATCH /notifications/:id/read — mark as read
router.patch('/:id/read', authenticateToken, async (req: Request, res: Response) => {
  try {
    await query('UPDATE notifications SET is_read = 1 WHERE id = ?', [req.params.id]);
    res.json({ message: 'Notification lue.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// PATCH /notifications/read-all — mark all as read
router.patch('/read-all', authenticateToken, async (req: any, res: Response) => {
  try {
    const userId = req.user.userId;
    await query('UPDATE notifications SET is_read = 1 WHERE (user_id = ? OR user_id IS NULL)', [userId]);
    res.json({ message: 'Toutes les notifications marquées comme lues.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// DELETE /notifications/:id
router.delete('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    await query('DELETE FROM notifications WHERE id = ?', [req.params.id]);
    res.json({ message: 'Notification supprimée.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// Utility: create notification (used by event system)
export const createNotification = async (
  type: string,
  title: string,
  message: string,
  userId?: string,
  entityId?: string,
  entityType?: string
) => {
  const id = uuidv4();
  await query(
    'INSERT INTO notifications (id, user_id, type, title, message, entity_id, entity_type) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, userId || null, type, title, message, entityId || null, entityType || null]
  );
  return id;
};

export default router;
