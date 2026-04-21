import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, ArrowRight, Users, BarChart3, FileText } from 'lucide-react';
import './Landing.css';

export const Landing: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="landing-container">
      <div className="landing-content">
        <div className="landing-header">
          <h1 className="landing-brand">SKORA</h1>
          <p className="landing-subtitle">Plateforme intelligente de gestion des ressources humaines</p>
        </div>

        <div className="landing-features">
          <div className="landing-feature">
            <Users size={22} />
            <span>Gestion des candidatures</span>
          </div>
          <div className="landing-feature">
            <BarChart3 size={22} />
            <span>Tableaux de bord & KPIs</span>
          </div>
          <div className="landing-feature">
            <FileText size={22} />
            <span>Documents automatisés</span>
          </div>
        </div>

        <div className="landing-cta" onClick={() => navigate('/login')}>
          <div className="card-icon recruiter-icon">
            <Briefcase size={40} />
          </div>
          <h2>Accéder à l'espace RH</h2>
          <p>Gérez vos recrutements, suivez les candidatures, pilotez vos indicateurs et générez vos documents RH.</p>
          <button className="card-btn recruiter-btn">
            Connexion <ArrowRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};
