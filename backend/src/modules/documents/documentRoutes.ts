import { Router, Request, Response } from 'express';
import { authenticateToken } from '../../middlewares/auth';
import { skoraEvents, EVENTS } from '../../events/eventBus';
import { query } from '../../config/db';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

// CSS partagé pour tous les documents générés
export const DOCUMENT_CSS = `
  .doc-container { font-family: 'Segoe UI', sans-serif; max-width: 800px; margin: 0 auto; padding: 40px; color: #1e293b; }
  .doc-header { text-align: center; border-bottom: 3px solid #7c3aed; padding-bottom: 20px; margin-bottom: 30px; }
  .doc-header .logo { font-size: 28px; font-weight: 800; color: #7c3aed; letter-spacing: 2px; }
  .doc-header h1 { font-size: 22px; margin: 10px 0 5px; color: #1e293b; }
  .doc-header .doc-date, .doc-header .doc-ref { color: #64748b; font-size: 13px; margin: 2px 0; }
  section { margin-bottom: 25px; }
  section h2 { font-size: 16px; color: #7c3aed; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 12px; }
  .info-table { width: 100%; border-collapse: collapse; }
  .info-table td { padding: 8px 12px; border-bottom: 1px solid #f1f5f9; }
  .info-table .label { font-weight: 600; width: 200px; color: #475569; }
  .eval-table { width: 100%; border-collapse: collapse; }
  .eval-table th { background: #7c3aed; color: white; padding: 10px; text-align: left; font-size: 13px; }
  .eval-table td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; font-size: 13px; }
  .eval-table .score { color: #f59e0b; font-size: 15px; }
  .eval-table .score-num { font-weight: 600; color: #7c3aed; }
  .eval-table .total-row td { background: #f8fafc; font-size: 14px; }
  .feedback-box { background: #f8fafc; border-left: 3px solid #7c3aed; padding: 15px; border-radius: 4px; white-space: pre-wrap; }
  .decision-box { text-align: center; padding: 15px; border-radius: 8px; font-size: 16px; font-weight: 600; }
  .decision-box.embaucher { background: #10b98120; color: #059669; border: 2px solid #10b981; }
  .decision-box.a_revoir { background: #f59e0b20; color: #d97706; border: 2px solid #f59e0b; }
  .decision-box.rejeter { background: #ef444420; color: #dc2626; border: 2px solid #ef4444; }
  .doc-footer { margin-top: 40px; padding-top: 15px; border-top: 1px solid #e2e8f0; text-align: center; color: #94a3b8; font-size: 11px; }
`;

// GET /documents — Liste les documents générés
router.get('/', authenticateToken, async (_req: Request, res: Response) => {
  try {
    let { rows } = await query('SELECT id, title, type, entity_id, entity_type, file_url, status, created_at FROM documents ORDER BY created_at DESC');

    if (rows.length === 0) {
      const demoId = uuidv4();
      const now = new Date();
      const ref = `SKR-DEMO-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
      const demoContent = `
        <div class="doc-container">
          <header class="doc-header">
            <div class="logo">SKORA</div>
            <h1>Document de démonstration</h1>
            <p class="doc-date">Date: ${now.toLocaleDateString('fr-FR')}</p>
            <p class="doc-ref">Référence: ${ref}</p>
          </header>
          <section>
            <h2>Objectif</h2>
            <p>Ce document fictif est généré automatiquement pour vérifier que le module Documents fonctionne correctement.</p>
          </section>
          <section>
            <h2>Prochaine étape</h2>
            <p>Les nouveaux documents (compte rendu, approbation RH, etc.) apparaîtront ici après les actions RH dans les modules Evaluation et Approbation.</p>
          </section>
          <footer class="doc-footer">SKORA SaaS RH - Document système</footer>
        </div>
      `;

      await query(
        'INSERT INTO documents (id, title, type, entity_id, entity_type, content, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [demoId, 'Document de démonstration SKORA', 'rapport', null, null, demoContent, 'GENERE']
      );

      const refreshed = await query('SELECT id, title, type, entity_id, entity_type, file_url, status, created_at FROM documents ORDER BY created_at DESC');
      rows = refreshed.rows;
    }

    const documents = rows.map((r: any) => ({
      id: r.id,
      title: r.title,
      type: r.type,
      entityId: r.entity_id,
      entityType: r.entity_type,
      fileUrl: r.file_url,
      status: r.status,
      createdAt: r.created_at,
    }));
    res.json(documents);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur lors de la récupération des documents.' });
  }
});

// POST /documents/generate — Demander la génération d'un document (asynchrone)
router.post('/generate', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { title, type, entityId, entityType } = req.body;

    if (!title || !type) {
      return res.status(400).json({ error: 'Titre et type obligatoires.' });
    }

    const docId = uuidv4();

    await query(
      `INSERT INTO documents (id, title, type, entity_id, entity_type, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [docId, title, type, entityId || null, entityType || null, 'EN_COURS']
    );

    // Event-driven : la génération se fait en arrière-plan via la JobQueue
    skoraEvents.emitAsync(EVENTS.DOCUMENT_REQUESTED, {
      id: docId,
      type,
      data: { title, entityId, entityType },
    });

    // Réponse immédiate (traitement asynchrone)
    res.status(202).json({
      message: 'Génération du document lancée en arrière-plan.',
      documentId: docId,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// GET /documents/:id — Détail d'un document (métadonnées)
router.get('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { rows } = await query('SELECT * FROM documents WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Document introuvable.' });
    }
    const r = rows[0] as any;
    res.json({
      id: r.id,
      title: r.title,
      type: r.type,
      entityId: r.entity_id,
      entityType: r.entity_type,
      content: r.content,
      fileUrl: r.file_url,
      status: r.status,
      createdAt: r.created_at,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// GET /documents/:id/html — Rendu HTML complet (pour prévisualisation / impression)
router.get('/:id/html', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { rows } = await query('SELECT * FROM documents WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Document introuvable.' });
    }
    const doc = rows[0] as any;
    if (!doc.content) {
      return res.status(404).json({ error: 'Contenu non encore généré.' });
    }

    const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>${doc.title}</title>
  <style>
    body { margin: 0; background: #f1f5f9; }
    @media print { body { background: white; } .doc-container { padding: 20px; } }
    ${DOCUMENT_CSS}
  </style>
</head>
<body>${doc.content}</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

export default router;
