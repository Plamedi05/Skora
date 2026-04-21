import { EventEmitter } from 'events';

class EventBus extends EventEmitter {
  emitAsync(event: string, data: any) {
    console.log(`[EventBus] 📡 Émission : ${event}`);
    this.emit(event, data);
  }
}

export const skoraEvents = new EventBus();

// Catalogue centralisé de tous les événements du système
export const EVENTS = {
  // Recrutement
  CANDIDATE_CREATED: 'candidate.created',
  CANDIDATE_STATUS_CHANGED: 'candidate.status_changed',
  CANDIDATE_DELETED: 'candidate.deleted',
  // IA
  EVALUATION_SUBMITTED: 'evaluation.submitted',
  AI_ANALYSIS_COMPLETE: 'ai.analysis_complete',
  // Documents
  DOCUMENT_REQUESTED: 'document.requested',
  DOCUMENT_GENERATED: 'document.generated',
  // Employés
  EMPLOYEE_CREATED: 'employee.created',
  EMPLOYEE_UPDATED: 'employee.updated',
  // Chatbot
  CHATBOT_COMPLETED: 'chatbot.completed',
  // Evaluations
  EVALUATION_SCORE_HIGH: 'evaluation.score_high',
  EVALUATION_REJECTED: 'evaluation.rejected',
  // Approvals
  APPROVAL_DECIDED: 'approval.decided',
  CANDIDATE_APPROVED: 'candidate.approved',
  CANDIDATE_REJECTED_FINAL: 'candidate.rejected_final',
  // Onboarding
  ONBOARDING_STARTED: 'onboarding.started',
  ONBOARDING_COMPLETED: 'onboarding.completed',
  // Turnover
  TURNOVER_RISK_HIGH: 'turnover.risk_high',
  // Notifications
  NOTIFICATION_CREATED: 'notification.created',
};
