import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import { initDb } from './models/initDb';

// Modules (organisation modulaire)
import authRoutes from './routes/authRoutes';
import recruitmentRoutes from './modules/recruitment/recruitmentRoutes';
import employeeRoutes from './modules/employees/employeeRoutes';
import documentRoutes from './modules/documents/documentRoutes';
import kpiRoutes from './modules/kpi/kpiRoutes';
import chatbotRoutes from './modules/chatbot/chatbotRoutes';
import evaluationRoutes from './modules/evaluation/evaluationRoutes';
import approvalRoutes from './modules/approval/approvalRoutes';
import onboardingRoutes from './modules/onboarding/onboardingRoutes';
import turnoverRoutes from './modules/turnover/turnoverRoutes';
import notificationRoutes from './modules/notification/notificationRoutes';

// Event-driven : initialisation des listeners
import './jobs/jobQueue';

dotenv.config();

const app = express();
const PORT = process.env.BACKEND_PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// Health check
app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// API-first : toutes les routes versionnées sous /api/v1
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/recruitment', recruitmentRoutes);
app.use('/api/v1/employees', employeeRoutes);
app.use('/api/v1/documents', documentRoutes);
app.use('/api/v1/kpis', kpiRoutes);
app.use('/api/v1/chatbot', chatbotRoutes);
app.use('/api/v1/evaluations', evaluationRoutes);
app.use('/api/v1/approvals', approvalRoutes);
app.use('/api/v1/onboarding', onboardingRoutes);
app.use('/api/v1/turnover', turnoverRoutes);
app.use('/api/v1/notifications', notificationRoutes);

// Rétrocompatibilité pour le frontend existant
app.use('/api/auth', authRoutes);

// 404
app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Route non trouvée' });
});

// Initialisation DB puis démarrage serveur (asynchrone)
initDb().then(() => {
  app.listen(PORT, () => {
    console.log(`✅ SKORA Backend running on port ${PORT}`);
    console.log(`📍 API-first : http://localhost:${PORT}/api/v1`);
    console.log(`🔔 Event-driven : EventBus + JobQueue actifs`);
  });
});
