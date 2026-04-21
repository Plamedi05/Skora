import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../config/db';

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_skora';

export const register = async (req: Request, res: Response) => {
  try {
    const { firstName, lastName, email, password, role, age, targetPosition } = req.body;
    
    const userRole = role === 'CANDIDATE' ? 'CANDIDATE' : 'HR';

    // Check if user exists
    const userCheck = await query('SELECT id FROM users WHERE email = $1', [email]);
    if (userCheck.rows.length > 0) {
      return res.status(400).json({ error: 'Cet email est déjà utilisé.' });
    }
    
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const confToken = uuidv4();
    const userId = uuidv4();
    
    await query(
      `INSERT INTO users (id, first_name, last_name, email, password_hash, confirmation_token, role, age, target_position)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [userId, firstName, lastName, email, passwordHash, confToken, userRole, age || null, targetPosition || null]
    );

    // Générer un token JWT pour auto-connexion après inscription
    const token = jwt.sign({ userId, role: userRole }, JWT_SECRET, { expiresIn: '1d' });

    res.status(201).json({ 
      message: 'Inscription réussie.',
      token,
      user: {
        id: userId,
        firstName,
        lastName,
        email,
        role: userRole
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur lors de l\'inscription' });
  }
};

export const confirmEmail = async (req: Request, res: Response) => {
  try {
    const { token } = req.body;
    
    const userResult = await query('SELECT id FROM users WHERE confirmation_token = $1', [token]);
    if (userResult.rows.length === 0) {
      return res.status(400).json({ error: 'Token invalide ou expiré.' });
    }
    
    const userId = userResult.rows[0].id;
    await query(`UPDATE users SET is_email_confirmed = TRUE, confirmation_token = NULL WHERE id = $1`, [userId]);
    
    res.json({ message: 'Email confirmé avec succès.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur lors de la confirmation' });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    
    const userResult = await query('SELECT * FROM users WHERE email = $1', [email]);
    if (userResult.rows.length === 0) {
      return res.status(400).json({ error: 'Identifiants invalides.' });
    }
    
    const user = userResult.rows[0];
    
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({ error: 'Identifiants invalides.' });
    }
    
    const payload = {
      userId: user.id,
      role: user.role
    };
    
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '1d' });
    
    res.json({
      token,
      user: {
        id: user.id,
        firstName: user.first_name,
        lastName: user.last_name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur lors de la connexion' });
  }
};

// Assuming auth requested with AuthRequest
export const getMe = async (req: any, res: Response) => {
  try {
    const userId = req.user.userId;
    const userResult = await query('SELECT id, first_name, last_name, email, role, created_at FROM users WHERE id = $1', [userId]);
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'Utilisateur non trouvé' });
    }
    
    const user = userResult.rows[0];
    res.json({
      id: user.id,
      firstName: user.first_name,
      lastName: user.last_name,
      email: user.email,
      role: user.role
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
};
