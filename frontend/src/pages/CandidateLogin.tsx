import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { LogIn, Mail, Lock } from 'lucide-react';
import './Auth.css';

export const CandidateLogin: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { loginState } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await axios.post('/api/auth/login', { email, password });
      if (response.data.user.role !== 'CANDIDATE') {
        setError('Ce compte n\'est pas un compte candidat.');
        setIsLoading(false);
        return;
      }
      loginState(response.data.token, response.data.user);
      navigate('/candidate/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Une erreur est survenue lors de la connexion.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <h1 className="brand-title">SKORA</h1>
          <p className="role-badge candidate-badge">Espace Candidat</p>
          <p>Connectez-vous pour postuler</p>
        </div>

        {error && <div className="error-msg">{error}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="input-group">
            <Mail size={20} className="input-icon" />
            <input
              type="email"
              placeholder="Adresse email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="input-group">
            <Lock size={20} className="input-icon" />
            <input
              type="password"
              placeholder="Mot de passe"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" disabled={isLoading} className="submit-btn candidate-submit">
            {isLoading ? 'Connexion en cours...' : 'Se connecter'}
            {!isLoading && <LogIn size={20} className="btn-icon" />}
          </button>
        </form>

        <div className="auth-footer">
          <p>Pas encore de compte ? <Link to="/candidate/register">Créer un compte candidat</Link></p>
          <p className="back-link"><Link to="/welcome">← Retour à l'accueil</Link></p>
        </div>
      </div>
    </div>
  );
};
