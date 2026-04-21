import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useTheme } from '../context/ThemeContext';
import {
  TrendingDown, AlertTriangle, Shield, ShieldAlert,
  ShieldCheck, BarChart3, RefreshCw, Trash2, Search
} from 'lucide-react';

interface TurnoverRisk {
  id: string;
  employeeId: string;
  employeeName: string;
  employeePosition: string;
  employeeDepartment: string;
  riskLevel: string;
  riskScore: number;
  factors: string[];
  alertSent: boolean;
  createdAt: string;
  updatedAt: string;
}

interface Stats {
  total: number;
  high: number;
  medium: number;
  low: number;
  alertsSent: number;
}

const LEVEL_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  HIGH: { label: 'Élevé', color: '#ef4444', icon: <ShieldAlert size={16} /> },
  MEDIUM: { label: 'Moyen', color: '#f59e0b', icon: <Shield size={16} /> },
  LOW: { label: 'Faible', color: '#10b981', icon: <ShieldCheck size={16} /> },
};

export const TurnoverPage: React.FC = () => {
  const { t } = useTheme();
  const [risks, setRisks] = useState<TurnoverRisk[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'HIGH' | 'MEDIUM' | 'LOW'>('all');
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);

  const token = localStorage.getItem('skora_token');
  const headers = { Authorization: `Bearer ${token}` };

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const [risksRes, statsRes] = await Promise.all([
        axios.get('/api/v1/turnover', { headers }),
        axios.get('/api/v1/turnover/stats', { headers }),
      ]);
      setRisks(risksRes.data);
      setStats(statsRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const runAnalysis = async () => {
    setAnalyzing(true);
    try {
      await axios.post('/api/v1/turnover/analyze', {}, { headers });
      await fetchData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Erreur');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Supprimer cette analyse de risque ?')) return;
    try {
      await axios.delete(`/api/v1/turnover/${id}`, { headers });
      await fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  const filtered = risks
    .filter(r => filter === 'all' || r.riskLevel === filter)
    .filter(r => `${r.employeeName} ${r.employeePosition} ${r.employeeDepartment}`.toLowerCase().includes(search.toLowerCase()));

  if (loading) return <div className="placeholder-page"><p>{t('loading')}</p></div>;

  return (
    <div className="module-page turnover-page">
      <div className="module-header">
        <div>
          <h2><TrendingDown size={24} style={{ verticalAlign: 'middle', marginRight: 8 }} />Turnover</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Détection du risque de départ et alertes</p>
        </div>
        <button className="primary-btn" onClick={runAnalysis} disabled={analyzing}>
          <RefreshCw size={16} className={analyzing ? 'spinning' : ''} /> {analyzing ? 'Analyse...' : 'Lancer l\'analyse'}
        </button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="eval-summary">
          <div className="eval-summary-card">
            <span className="eval-summary-value">{stats.total}</span>
            <span className="eval-summary-label">Employés analysés</span>
          </div>
          <div className="eval-summary-card" style={{ borderTopColor: '#ef4444' }}>
            <span className="eval-summary-value" style={{ color: '#ef4444' }}>{stats.high}</span>
            <span className="eval-summary-label">Risque élevé</span>
          </div>
          <div className="eval-summary-card" style={{ borderTopColor: '#f59e0b' }}>
            <span className="eval-summary-value" style={{ color: '#f59e0b' }}>{stats.medium}</span>
            <span className="eval-summary-label">Risque moyen</span>
          </div>
          <div className="eval-summary-card" style={{ borderTopColor: '#10b981' }}>
            <span className="eval-summary-value" style={{ color: '#10b981' }}>{stats.low}</span>
            <span className="eval-summary-label">Risque faible</span>
          </div>
          <div className="eval-summary-card">
            <span className="eval-summary-value">{stats.alertsSent}</span>
            <span className="eval-summary-label">Alertes envoyées</span>
          </div>
        </div>
      )}

      {/* Filters */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="search-bar" style={{ flex: 1 }}>
          <Search size={18} />
          <input placeholder="Rechercher un employé..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="onb-filters">
          <button className={`onb-filter-btn ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>Tous</button>
          <button className={`onb-filter-btn ${filter === 'HIGH' ? 'active' : ''}`} onClick={() => setFilter('HIGH')}>
            <ShieldAlert size={14} /> Élevé
          </button>
          <button className={`onb-filter-btn ${filter === 'MEDIUM' ? 'active' : ''}`} onClick={() => setFilter('MEDIUM')}>
            <Shield size={14} /> Moyen
          </button>
          <button className={`onb-filter-btn ${filter === 'LOW' ? 'active' : ''}`} onClick={() => setFilter('LOW')}>
            <ShieldCheck size={14} /> Faible
          </button>
        </div>
      </div>

      {/* Risk list */}
      {filtered.length === 0 ? (
        <div className="empty-state" style={{ padding: 60 }}>
          <TrendingDown size={48} />
          <p>{risks.length === 0 ? 'Lancez une analyse pour détecter les risques' : 'Aucun résultat'}</p>
        </div>
      ) : (
        <div className="turnover-grid">
          {filtered.map(r => {
            const cfg = LEVEL_CONFIG[r.riskLevel] || LEVEL_CONFIG.LOW;
            return (
              <div key={r.id} className="turnover-card" style={{ borderLeftColor: cfg.color }}>
                <div className="turnover-card-header">
                  <div className="turnover-card-info">
                    <h4>{r.employeeName}</h4>
                    <p>{r.employeePosition} — {r.employeeDepartment}</p>
                  </div>
                  <div className="turnover-card-level" style={{ color: cfg.color, background: `${cfg.color}12` }}>
                    {cfg.icon} {cfg.label}
                  </div>
                </div>

                {/* Risk score bar */}
                <div className="turnover-score-section">
                  <div className="turnover-score-bar">
                    <div className="turnover-score-fill" style={{ width: `${r.riskScore}%`, background: cfg.color }} />
                  </div>
                  <span className="turnover-score-value" style={{ color: cfg.color }}>{r.riskScore}%</span>
                </div>

                {/* Factors */}
                {r.factors.length > 0 && (
                  <div className="turnover-factors">
                    {r.factors.map((f, i) => (
                      <span key={i} className="turnover-factor-tag">
                        <AlertTriangle size={12} /> {f}
                      </span>
                    ))}
                  </div>
                )}

                <div className="turnover-card-footer">
                  {r.alertSent && (
                    <span className="turnover-alert-badge">
                      <AlertTriangle size={12} /> Alerte envoyée
                    </span>
                  )}
                  <button className="delete-btn small" onClick={() => handleDelete(r.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
