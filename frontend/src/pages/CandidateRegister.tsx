import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { User, Mail, Lock, Calendar, Briefcase } from 'lucide-react';
import './Auth.css';

export const CandidateRegister: React.FC = () => {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    age: '',
    targetPosition: '',
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { loginState } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await axios.post('/api/auth/register', {
        ...formData,
        role: 'CANDIDATE',
      });
      if (response.data.token && response.data.user) {
        loginState(response.data.token, response.data.user);
        navigate('/candidate/dashboard');
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Erreur lors de l\'inscription.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
    <div className="auth-container">
      <div className="auth-card register-card">
        <div className="auth-header">
          <h1 className="brand-title">SKORA</h1>
          <p className="role-badge candidate-badge">Espace Candidat</p>
          <p>Créez votre compte pour postuler</p>
        </div>

        {error && <div className="error-msg">{error}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="input-group">
            <User size={20} className="input-icon" />
            <input type="text" name="firstName" placeholder="Prénom" value={formData.firstName} onChange={handleChange} required />
          </div>
          <div className="input-group">
            <User size={20} className="input-icon" />
            <input type="text" name="lastName" placeholder="Nom" value={formData.lastName} onChange={handleChange} required />
          </div>
          <div className="input-group">
            <Mail size={20} className="input-icon" />
            <input type="email" name="email" placeholder="Email" value={formData.email} onChange={handleChange} required />
          </div>
          <div className="input-group">
            <Lock size={20} className="input-icon" />
            <input type="password" name="password" placeholder="Mot de passe" value={formData.password} onChange={handleChange} required />
          </div>
          <div className="input-group">
            <Calendar size={20} className="input-icon" />
            <input type="number" name="age" placeholder="Âge" min="16" max="99" value={formData.age} onChange={handleChange} required />
          </div>
          <div className="input-group">
            <Briefcase size={20} className="input-icon" />
            <input type="text" name="targetPosition" placeholder="Poste visé" value={formData.targetPosition} onChange={handleChange} required />
          </div>
          <button type="submit" disabled={isLoading} className="submit-btn candidate-submit">
            {isLoading ? 'Création en cours...' : 'Créer mon compte candidat'}
          </button>
        </form>

        <div className="auth-footer">
          <p>Déjà inscrit(e) ? <Link to="/candidate/login">Connectez-vous</Link></p>
          <p className="back-link"><Link to="/welcome">← Retour à l'accueil</Link></p>
        </div>
      </div>
    </div>
  );
};
