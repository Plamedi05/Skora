import { Router } from 'express';
import { register, login, confirmEmail, getMe } from '../controllers/authController';
import { authenticateToken } from '../middlewares/auth';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/confirm-email', confirmEmail);
router.get('/me', authenticateToken, getMe as any);

export default router;
