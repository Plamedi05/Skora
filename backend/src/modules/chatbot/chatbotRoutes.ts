import { Router, Request, Response } from 'express';
import { authenticateToken } from '../../middlewares/auth';
import { ChatbotEngine } from './chatbotEngine';

const router = Router();

// ============================================================
// POST /start — Démarrer une nouvelle conversation chatbot
// (RH auth)
// ============================================================
router.post('/start', authenticateToken, async (req: Request, res: Response) => {
  try {
    const lang = req.body.language || 'fr';
    const result = await ChatbotEngine.startConversation(lang);
    res.status(201).json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur lors du démarrage de la conversation.' });
  }
});

// ============================================================
// POST /:conversationId/message — Envoyer un message au chatbot
// (RH auth)
// ============================================================
router.post('/:conversationId/message', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { message, language } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Le message ne peut pas être vide.' });
    }
    const response = await ChatbotEngine.processMessage(
      req.params.conversationId,
      message.trim(),
      language || 'fr'
    );
    res.json(response);
  } catch (error: any) {
    console.error(error);
    res.status(400).json({ error: error.message || 'Erreur lors du traitement du message.' });
  }
});

export default router;
