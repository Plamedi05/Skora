import React, { useState, useRef, useEffect } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LayoutDashboard, MessageSquare, FileUp, LogOut, Settings as SettingsIcon, Bell } from 'lucide-react';
import '../components/DashboardLayout.css';

export const CandidateDashboardLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/welcome');
  };

  const navItems = [
    { to: '/candidate/dashboard', icon: <LayoutDashboard size={20} />, label: 'Tableau de bord' },
    { to: '/candidate/chatbot', icon: <MessageSquare size={20} />, label: 'Chatbot IA' },
    { to: '/candidate/cv', icon: <FileUp size={20} />, label: 'Mon CV' },
    { to: '/candidate/notifications', icon: <Bell size={20} />, label: 'Notifications' },
    { to: '/candidate/settings', icon: <SettingsIcon size={20} />, label: 'Paramètres' },
  ];

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-header">
          <h1 className="brand-logo">SKORA</h1>
          <span className="rh-badge candidate-space-badge">Espace Candidat</span>
        </div>

        <nav className="nav-menu">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/candidate/dashboard'}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button className="logout-btn" onClick={handleLogout}>
            <LogOut size={18} />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      <div className="main-content">
        <header className="topbar">
          <div className="topbar-left"></div>
          <div className="topbar-right">
            <div className="user-greeting">
              <span className="greeting-text">
                Bonjour, <strong>{user?.firstName} {user?.lastName}</strong>
              </span>
              <div className="user-avatar">
                {user?.firstName?.charAt(0)}{user?.lastName?.charAt(0)}
              </div>
            </div>
          </div>
        </header>

        <main className="content-wrapper">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

// ---- Candidate Home ----
export const CandidateHome: React.FC = () => {
  const { user } = useAuth();

  return (
    <div className="dashboard-page">
      <h2>Bienvenue, {user?.firstName} !</h2>
      <div className="kpi-grid">
        <div className="kpi-card" style={{ cursor: 'pointer' }} onClick={() => window.location.href = '/candidate/chatbot'}>
          <MessageSquare size={28} style={{ color: 'var(--primary-color)', marginBottom: 8 }} />
          <h3>Chatbot IA</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Discutez avec notre assistant pour pré-qualifier votre candidature</p>
        </div>
        <div className="kpi-card" style={{ cursor: 'pointer' }} onClick={() => window.location.href = '/candidate/cv'}>
          <FileUp size={28} style={{ color: '#10b981', marginBottom: 8 }} />
          <h3>Mon CV</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Chargez votre CV pour compléter votre profil</p>
        </div>
      </div>
    </div>
  );
};

// ---- CV Upload Page ----
export const CandidateCVPage: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      const maxSize = 5 * 1024 * 1024; // 5 MB
      if (selected.size > maxSize) {
        setError('Le fichier ne doit pas dépasser 5 Mo.');
        return;
      }
      const allowed = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
      if (!allowed.includes(selected.type)) {
        setError('Seuls les fichiers PDF et Word sont acceptés.');
        return;
      }
      setFile(selected);
      setError('');
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('cv', file);

      const token = localStorage.getItem('skora_token');
      await fetch('/api/v1/candidates/cv', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      setUploaded(true);
      setFile(null);
    } catch (err: any) {
      setError('Erreur lors du chargement du CV.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <h2>Mon CV</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Chargez votre CV pour compléter votre candidature</p>
        </div>
      </div>

      <div className="cv-upload-zone" onClick={() => fileInputRef.current?.click()}>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.doc,.docx"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        <FileUp size={48} style={{ color: 'var(--primary-color)', marginBottom: 12 }} />
        {file ? (
          <p className="cv-filename">{file.name}</p>
        ) : (
          <>
            <p style={{ fontWeight: 600, color: 'var(--text-color)' }}>Cliquez pour sélectionner un fichier</p>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>PDF ou Word, 5 Mo max</p>
          </>
        )}
      </div>

      {error && <div className="error-msg" style={{ marginTop: 12 }}>{error}</div>}

      {file && (
        <button className="primary-btn" onClick={handleUpload} disabled={uploading} style={{ marginTop: 16 }}>
          {uploading ? 'Envoi en cours...' : 'Envoyer mon CV'}
        </button>
      )}

      {uploaded && (
        <div className="qualification-banner success" style={{ marginTop: 16 }}>
          <div>
            <p className="qual-level">CV envoyé avec succès !</p>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Votre CV a été transmis à l'équipe RH.</p>
          </div>
        </div>
      )}
    </div>
  );
};
