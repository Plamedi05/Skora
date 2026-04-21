import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useTheme } from '../context/ThemeContext';
import {
  UserCheck, CheckSquare, Square, Search,
  BarChart3, Clock, CheckCircle, Users
} from 'lucide-react';

interface OnboardingTask {
  key: string;
  label: string;
  done: boolean;
}

interface Onboarding {
  id: string;
  employeeId: string;
  candidateId: string | null;
  employeeName: string;
  employeePosition: string;
  employeeDepartment: string;
  status: string;
  startDate: string;
  endDate: string | null;
  tasks: OnboardingTask[];
  progress: number;
  createdAt: string;
}

interface Stats {
  total: number;
  enCours: number;
  termine: number;
  avgProgress: number;
}

export const OnboardingPage: React.FC = () => {
  const { t } = useTheme();
  const [onboardings, setOnboardings] = useState<Onboarding[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [selectedOnb, setSelectedOnb] = useState<Onboarding | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'EN_COURS' | 'TERMINE'>('all');
  const [loading, setLoading] = useState(true);

  const token = localStorage.getItem('skora_token');
  const headers = { Authorization: `Bearer ${token}` };

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const [onbRes, statsRes] = await Promise.all([
        axios.get('/api/v1/onboarding', { headers }),
        axios.get('/api/v1/onboarding/stats', { headers }),
      ]);
      setOnboardings(onbRes.data);
      setStats(statsRes.data);
      // Refresh selected
      if (selectedOnb) {
        const updated = onbRes.data.find((o: Onboarding) => o.id === selectedOnb.id);
        if (updated) setSelectedOnb(updated);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const toggleTask = async (onbId: string, taskKey: string, done: boolean) => {
    try {
      await axios.patch(`/api/v1/onboarding/${onbId}/task`, { taskKey, done }, { headers });
      await fetchData();
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.error || 'Erreur');
    }
  };

  const filtered = onboardings
    .filter(o => filter === 'all' || o.status === filter)
    .filter(o => `${o.employeeName} ${o.employeePosition}`.toLowerCase().includes(search.toLowerCase()));

  if (loading) return <div className="placeholder-page"><p>{t('loading')}</p></div>;

  return (
    <div className="module-page onboarding-page">
      <div className="module-header">
        <div>
          <h2><UserCheck size={24} style={{ verticalAlign: 'middle', marginRight: 8 }} />Onboarding</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Suivez l'intégration des nouveaux employés</p>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="eval-summary">
          <div className="eval-summary-card">
            <span className="eval-summary-value">{stats.total}</span>
            <span className="eval-summary-label">Total</span>
          </div>
          <div className="eval-summary-card" style={{ borderTopColor: '#f59e0b' }}>
            <span className="eval-summary-value" style={{ color: '#f59e0b' }}>{stats.enCours}</span>
            <span className="eval-summary-label">En cours</span>
          </div>
          <div className="eval-summary-card" style={{ borderTopColor: '#10b981' }}>
            <span className="eval-summary-value" style={{ color: '#10b981' }}>{stats.termine}</span>
            <span className="eval-summary-label">Terminés</span>
          </div>
          <div className="eval-summary-card">
            <span className="eval-summary-value">{stats.avgProgress}%</span>
            <span className="eval-summary-label">Progression moy.</span>
          </div>
        </div>
      )}

      <div className="eval-layout">
        {/* Left: list */}
        <div className="eval-candidates-panel">
          <div className="search-bar">
            <Search size={18} />
            <input placeholder="Rechercher..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>

          <div className="onb-filters">
            <button className={`onb-filter-btn ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>
              <Users size={14} /> Tous
            </button>
            <button className={`onb-filter-btn ${filter === 'EN_COURS' ? 'active' : ''}`} onClick={() => setFilter('EN_COURS')}>
              <Clock size={14} /> En cours
            </button>
            <button className={`onb-filter-btn ${filter === 'TERMINE' ? 'active' : ''}`} onClick={() => setFilter('TERMINE')}>
              <CheckCircle size={14} /> Terminés
            </button>
          </div>

          <div className="eval-candidates-list">
            {filtered.length === 0 ? (
              <div className="empty-state" style={{ padding: 30 }}>
                <UserCheck size={32} />
                <p>Aucun onboarding</p>
              </div>
            ) : (
              filtered.map(o => (
                <div
                  key={o.id}
                  className={`eval-candidate-card ${selectedOnb?.id === o.id ? 'active' : ''}`}
                  onClick={() => setSelectedOnb(o)}
                >
                  <div className="eval-candidate-info">
                    <span className="eval-candidate-name">{o.employeeName}</span>
                    <span className="eval-candidate-position">{o.employeePosition} — {o.employeeDepartment}</span>
                  </div>
                  <div className="eval-candidate-meta">
                    <span className={`status-pill ${o.status === 'TERMINE' ? 'completed' : 'active'}`}>
                      {o.status === 'TERMINE' ? 'Terminé' : 'En cours'}
                    </span>
                    <span className="eval-count-badge">{o.progress}%</span>
                  </div>
                  <div className="onb-progress-bar">
                    <div className="onb-progress-fill" style={{ width: `${o.progress}%` }} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: detail */}
        <div className="eval-detail-panel">
          {!selectedOnb ? (
            <div className="empty-state" style={{ padding: 60 }}>
              <UserCheck size={48} />
              <p>Sélectionnez un onboarding pour voir les détails</p>
            </div>
          ) : (
            <>
              <div className="eval-detail-header">
                <div>
                  <h3>{selectedOnb.employeeName}</h3>
                  <p style={{ color: 'var(--text-muted)' }}>
                    {selectedOnb.employeePosition} — Début: {selectedOnb.startDate || 'N/A'}
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span className={`status-pill ${selectedOnb.status === 'TERMINE' ? 'completed' : 'active'}`}>
                    {selectedOnb.status === 'TERMINE' ? 'Terminé' : 'En cours'}
                  </span>
                  <span style={{ fontWeight: 700, fontSize: '1.2rem', color: 'var(--primary-color)' }}>
                    {selectedOnb.progress}%
                  </span>
                </div>
              </div>

              {/* Progress bar */}
              <div className="onb-progress-bar-large">
                <div className="onb-progress-fill" style={{ width: `${selectedOnb.progress}%` }} />
              </div>

              {/* Tasks */}
              <div className="onb-tasks">
                <h4>Checklist d'intégration</h4>
                {selectedOnb.tasks.map(task => (
                  <div
                    key={task.key}
                    className={`onb-task-row ${task.done ? 'done' : ''}`}
                    onClick={() => toggleTask(selectedOnb.id, task.key, !task.done)}
                  >
                    {task.done ? <CheckSquare size={20} className="onb-task-icon done" /> : <Square size={20} className="onb-task-icon" />}
                    <span className="onb-task-label">{task.label}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
