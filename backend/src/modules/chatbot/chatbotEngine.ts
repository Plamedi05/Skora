import { v4 as uuidv4 } from 'uuid';
import { query } from '../../config/db';
import { skoraEvents, EVENTS } from '../../events/eventBus';

// ============================================================
// Chatbot Engine — Machine à états conversationnelle
// Collecte d'informations + Pré-qualification automatique
// ============================================================

export enum ConversationStep {
  WELCOME = 'WELCOME',
  ASK_FIRST_NAME = 'ASK_FIRST_NAME',
  ASK_LAST_NAME = 'ASK_LAST_NAME',
  ASK_EMAIL = 'ASK_EMAIL',
  ASK_POSITION = 'ASK_POSITION',
  ASK_EXPERIENCE = 'ASK_EXPERIENCE',
  ASK_MOTIVATION = 'ASK_MOTIVATION',
  ASK_AVAILABILITY = 'ASK_AVAILABILITY',
  PRE_QUALIFICATION = 'PRE_QUALIFICATION',
  COMPLETED = 'COMPLETED',
}

export enum ConversationStatus {
  ACTIVE = 'ACTIVE',
  COMPLETED = 'COMPLETED',
  ABANDONED = 'ABANDONED',
}

interface ConversationData {
  firstName?: string;
  lastName?: string;
  email?: string;
  position?: string;
  experience?: string;
  motivation?: string;
  availability?: string;
}

interface BotResponse {
  message: string;
  step: ConversationStep;
  isComplete: boolean;
  qualification?: {
    score: number;
    level: string;
    recommendation: string;
  };
  candidateId?: string;
}

// Questions du bot par étape (FR + EN)
const botQuestions: Record<ConversationStep, Record<string, string>> = {
  [ConversationStep.WELCOME]: {
    fr: "Bonjour ! 👋 Je suis l'assistant RH SKORA. Je vais vous aider à enregistrer un nouveau candidat. Commençons : quel est son **prénom** ?",
    en: "Hello! 👋 I'm the SKORA HR assistant. I'll help you register a new candidate. Let's start: what is the candidate's **first name**?",
  },
  [ConversationStep.ASK_FIRST_NAME]: {
    fr: 'Quel est le **prénom** du candidat ?',
    en: 'What is the candidate\'s **first name**?',
  },
  [ConversationStep.ASK_LAST_NAME]: {
    fr: 'Merci ! Et son **nom de famille** ?',
    en: 'Thanks! And the candidate\'s **last name**?',
  },
  [ConversationStep.ASK_EMAIL]: {
    fr: 'Parfait. Quelle est l\'**adresse email** du candidat ?',
    en: 'Great. What is the candidate\'s **email address**?',
  },
  [ConversationStep.ASK_POSITION]: {
    fr: 'Pour quel **poste** le candidat est-il pressenti ?',
    en: 'Which **position** is the candidate being considered for?',
  },
  [ConversationStep.ASK_EXPERIENCE]: {
    fr: 'Combien d\'**années d\'expérience** le candidat a-t-il dans ce domaine ? (ex: 0, 2, 5+)',
    en: 'How many **years of experience** does the candidate have in this field? (e.g., 0, 2, 5+)',
  },
  [ConversationStep.ASK_MOTIVATION]: {
    fr: 'Décrivez brièvement les **points forts** du candidat pour ce poste (1-2 phrases) :',
    en: 'Briefly describe the candidate\'s **strengths** for this position (1-2 sentences):',
  },
  [ConversationStep.ASK_AVAILABILITY]: {
    fr: 'Quelle est la **disponibilité** du candidat ? (immédiate, 1 mois, 3 mois…)',
    en: 'What is the candidate\'s **availability**? (immediate, 1 month, 3 months...)',
  },
  [ConversationStep.PRE_QUALIFICATION]: {
    fr: '',
    en: '',
  },
  [ConversationStep.COMPLETED]: {
    fr: '',
    en: '',
  },
};

// Ordre des étapes
const stepFlow: ConversationStep[] = [
  ConversationStep.WELCOME,
  ConversationStep.ASK_FIRST_NAME,
  ConversationStep.ASK_LAST_NAME,
  ConversationStep.ASK_EMAIL,
  ConversationStep.ASK_POSITION,
  ConversationStep.ASK_EXPERIENCE,
  ConversationStep.ASK_MOTIVATION,
  ConversationStep.ASK_AVAILABILITY,
  ConversationStep.PRE_QUALIFICATION,
  ConversationStep.COMPLETED,
];

function getNextStep(current: ConversationStep): ConversationStep {
  const idx = stepFlow.indexOf(current);
  if (idx >= 0 && idx < stepFlow.length - 1) return stepFlow[idx + 1];
  return ConversationStep.COMPLETED;
}

// Validation email simple
function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ============================================================
// Algorithme de pré-qualification
// ============================================================
function preQualify(data: ConversationData): { score: number; level: string; recommendation: Record<string, string> } {
  let score = 0;

  // Expérience (0-40 pts)
  const exp = parseInt(data.experience || '0', 10);
  if (exp >= 5) score += 40;
  else if (exp >= 3) score += 30;
  else if (exp >= 1) score += 20;
  else score += 5;

  // Motivation (0-35 pts) — longueur + mots-clés
  const mot = (data.motivation || '').toLowerCase();
  if (mot.length > 80) score += 20;
  else if (mot.length > 30) score += 12;
  else score += 5;

  const keywords = ['passion', 'compétence', 'expérience', 'objectif', 'challenge', 'apprendre',
    'skill', 'experience', 'goal', 'motivated', 'contribute', 'growth', 'team', 'équipe'];
  const kwHits = keywords.filter(k => mot.includes(k)).length;
  score += Math.min(kwHits * 5, 15);

  // Disponibilité (0-15 pts)
  const avail = (data.availability || '').toLowerCase();
  if (avail.includes('immédiat') || avail.includes('immediate') || avail.includes('now')) score += 15;
  else if (avail.includes('1 mois') || avail.includes('1 month')) score += 10;
  else score += 5;

  // Complétude profil (0-10 pts)
  if (data.firstName && data.lastName && data.email && data.position) score += 10;

  score = Math.min(score, 100);

  let level: string;
  let recommendation: Record<string, string>;

  if (score >= 70) {
    level = 'QUALIFIE';
    recommendation = {
      fr: `Excellent profil. Score de pré-qualification : ${score}/100. Le candidat est transmis directement au pipeline RH pour évaluation approfondie. 🎯`,
      en: `Excellent profile. Pre-qualification score: ${score}/100. The candidate is forwarded directly to the HR pipeline for detailed evaluation. 🎯`,
    };
  } else if (score >= 40) {
    level = 'A_EVALUER';
    recommendation = {
      fr: `Profil intéressant. Score : ${score}/100. Le dossier du candidat est enregistré et sera examiné par l'équipe RH. 📋`,
      en: `Interesting profile. Score: ${score}/100. The candidate profile is recorded and will be reviewed by the HR team. 📋`,
    };
  } else {
    level = 'NON_QUALIFIE';
    recommendation = {
      fr: `Score : ${score}/100. Le profil est enregistré dans la base candidats, avec recommandation de revue manuelle. 📝`,
      en: `Score: ${score}/100. The profile is saved in the candidate database with a manual review recommendation. 📝`,
    };
  }

  return { score, level, recommendation };
}

// ============================================================
// Chatbot Engine — Gestion des conversations
// ============================================================
export const ChatbotEngine = {

  // Démarrer une nouvelle conversation
  async startConversation(lang: string = 'fr'): Promise<{ conversationId: string; response: BotResponse }> {
    const conversationId = uuidv4();
    const step = ConversationStep.WELCOME;

    await query(
      'INSERT INTO chat_conversations (id, current_step, status, language) VALUES (?, ?, ?, ?)',
      [conversationId, step, ConversationStatus.ACTIVE, lang]
    );

    // Message de bienvenue
    const message = botQuestions[step][lang] || botQuestions[step]['fr'];
    await this.saveMessage(conversationId, 'bot', message);

    return {
      conversationId,
      response: {
        message,
        step,
        isComplete: false,
      },
    };
  },

  // Traiter un message utilisateur
  async processMessage(conversationId: string, userMessage: string, lang: string = 'fr'): Promise<BotResponse> {
    // Récupérer la conversation
    const { rows } = await query('SELECT * FROM chat_conversations WHERE id = ?', [conversationId]);
    if (rows.length === 0) throw new Error('Conversation introuvable.');

    const conv = rows[0] as any;
    if (conv.status === ConversationStatus.COMPLETED) {
      return {
        message: lang === 'fr'
          ? 'Cette conversation est terminée. Vous pouvez en démarrer une nouvelle.'
          : 'This conversation has ended. You can start a new one.',
        step: ConversationStep.COMPLETED,
        isComplete: true,
      };
    }

    const currentStep = conv.current_step as ConversationStep;
    const data: ConversationData = conv.collected_data ? JSON.parse(conv.collected_data) : {};

    // Sauvegarder le message utilisateur
    await this.saveMessage(conversationId, 'user', userMessage);

    // Traiter selon l'étape courante et collecter les données
    let validationError: string | null = null;

    switch (currentStep) {
      case ConversationStep.WELCOME:
        data.firstName = userMessage.trim();
        break;
      case ConversationStep.ASK_LAST_NAME:
        data.lastName = userMessage.trim();
        break;
      case ConversationStep.ASK_EMAIL:
        if (!isValidEmail(userMessage.trim())) {
          validationError = lang === 'fr'
            ? "Hmm, cette adresse email ne semble pas valide. Pouvez-vous réessayer ? 📧"
            : "Hmm, that email doesn't look valid. Could you try again? 📧";
        } else {
          data.email = userMessage.trim().toLowerCase();
        }
        break;
      case ConversationStep.ASK_POSITION:
        data.position = userMessage.trim();
        break;
      case ConversationStep.ASK_EXPERIENCE:
        data.experience = userMessage.trim();
        break;
      case ConversationStep.ASK_MOTIVATION:
        data.motivation = userMessage.trim();
        break;
      case ConversationStep.ASK_AVAILABILITY:
        data.availability = userMessage.trim();
        break;
    }

    // Si erreur de validation, on reste sur la même étape
    if (validationError) {
      await this.saveMessage(conversationId, 'bot', validationError);
      return { message: validationError, step: currentStep, isComplete: false };
    }

    // Avancer à l'étape suivante
    const nextStep = getNextStep(currentStep);

    // Si on arrive à PRE_QUALIFICATION, on évalue et on crée le candidat
    if (nextStep === ConversationStep.PRE_QUALIFICATION) {
      const result = preQualify(data);
      const recMessage = result.recommendation[lang] || result.recommendation['fr'];

      // Créer le candidat dans la table candidates
      const candidateId = uuidv4();
      const resumeText = `Expérience: ${data.experience} ans | Motivation: ${data.motivation} | Disponibilité: ${data.availability}`;

      await query(
        'INSERT INTO candidates (id, first_name, last_name, email, position, status, ai_score, resume_text, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          candidateId,
          data.firstName,
          data.lastName,
          data.email,
          data.position || 'Non spécifié',
          result.level === 'QUALIFIE' ? 'PRE_QUALIFIE' : 'NOUVEAU',
          result.score,
          resumeText,
          `Pré-qualification chatbot: ${result.level} (${result.score}/100)`,
        ]
      );

      // Audit log
      await query(
        'INSERT INTO audit_logs (id, entity_id, entity_type, action, old_value, new_value) VALUES (?, ?, ?, ?, ?, ?)',
        [uuidv4(), candidateId, 'CANDIDATE', 'CHATBOT_CREATED', null, `Score: ${result.score}/100 - ${result.level}`]
      );

      // Lier le candidat à la conversation
      await query(
        'UPDATE chat_conversations SET candidate_id = ?, current_step = ?, status = ?, collected_data = ? WHERE id = ?',
        [candidateId, ConversationStep.COMPLETED, ConversationStatus.COMPLETED, JSON.stringify(data), conversationId]
      );

      // Événements
      skoraEvents.emitAsync(EVENTS.CANDIDATE_CREATED, {
        id: candidateId,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        position: data.position,
        status: result.level === 'QUALIFIE' ? 'PRE_QUALIFIE' : 'NOUVEAU',
        source: 'chatbot',
      });

      skoraEvents.emitAsync(EVENTS.CHATBOT_COMPLETED, {
        conversationId,
        candidateId,
        score: result.score,
        level: result.level,
      });

      const thankYou = lang === 'fr'
        ? `\n\nCandidat ${data.firstName} ${data.lastName} enregistré avec succès dans SKORA. ✅`
        : `\n\nCandidate ${data.firstName} ${data.lastName} has been successfully registered in SKORA. ✅`;

      const fullMessage = recMessage + thankYou;
      await this.saveMessage(conversationId, 'bot', fullMessage);

      return {
        message: fullMessage,
        step: ConversationStep.COMPLETED,
        isComplete: true,
        qualification: {
          score: result.score,
          level: result.level,
          recommendation: recMessage,
        },
        candidateId,
      };
    }

    // Sinon on continue la conversation
    await query(
      'UPDATE chat_conversations SET current_step = ?, collected_data = ? WHERE id = ?',
      [nextStep, JSON.stringify(data), conversationId]
    );

    const nextMessage = botQuestions[nextStep]?.[lang] || botQuestions[nextStep]?.['fr'] || '';
    await this.saveMessage(conversationId, 'bot', nextMessage);

    return { message: nextMessage, step: nextStep, isComplete: false };
  },

  // Récupérer l'historique d'une conversation
  async getHistory(conversationId: string): Promise<{ messages: any[]; conversation: any }> {
    const { rows: convRows } = await query('SELECT * FROM chat_conversations WHERE id = ?', [conversationId]);
    if (convRows.length === 0) throw new Error('Conversation introuvable.');

    const { rows: msgRows } = await query(
      'SELECT sender, content, created_at FROM chat_messages WHERE conversation_id = ? ORDER BY created_at ASC',
      [conversationId]
    );

    const conv = convRows[0] as any;
    return {
      conversation: {
        id: conv.id,
        currentStep: conv.current_step,
        status: conv.status,
        candidateId: conv.candidate_id,
        language: conv.language,
        createdAt: conv.created_at,
      },
      messages: (msgRows as any[]).map((m) => ({
        sender: m.sender,
        content: m.content,
        createdAt: m.created_at,
      })),
    };
  },

  // Lister les conversations (pour le dashboard RH)
  async listConversations(): Promise<any[]> {
    const { rows } = await query(
      `SELECT c.*, 
        (SELECT COUNT(*) FROM chat_messages WHERE conversation_id = c.id) as message_count
       FROM chat_conversations c ORDER BY c.created_at DESC`
    );
    return (rows as any[]).map((r) => ({
      id: r.id,
      currentStep: r.current_step,
      status: r.status,
      candidateId: r.candidate_id,
      language: r.language,
      messageCount: r.message_count,
      createdAt: r.created_at,
    }));
  },

  // Helper : sauvegarder un message
  async saveMessage(conversationId: string, sender: 'bot' | 'user', content: string) {
    await query(
      'INSERT INTO chat_messages (id, conversation_id, sender, content) VALUES (?, ?, ?, ?)',
      [uuidv4(), conversationId, sender, content]
    );
  },
};
