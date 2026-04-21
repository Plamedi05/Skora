import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useTheme } from '../context/ThemeContext';
import {
  CheckCircle, XCircle, Clock, Search, MessageSquare,
  ThumbsUp, ThumbsDown, AlertCircle, Star, User
} from 'lucide-react';

interface PendingCandidate {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  position: string;
  status: string;
  aiScore: number | null;
  evalCount: number;
  avgScore: number | null;
  lastRecommendation: string | null;
  createdAt: string;
}

interface Approval {
  id: string;
  candidateId: string;
  decision: string;
  decidedBy: string;
  decidedByName: string;
  candidateName: string;
  candidatePosition: string;
  comments: string;
  createdAt: string;
}

interface Stats {
  pending: number;
  approved: number;
  rejected: number;
  total: number;
}

const REC_LABELS: Record<string, { label: string; color: string }> = {
  EMBAUCHER: { label: 'Embaucher', color: '#10b981' },
  A_REVOIR: { label: 'À revoir', color: '#f59e0b' },
  REJETER: { label: 'Rejeter', color: '#ef4444' },
};

export const ApprovalPage: React.FC = () => {
  const { t } = useTheme();
  const [pending, setPending] = useState<PendingCandidate[]>([]);
  const [history, setHistory] = useState<Approval[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [deciding, setDeciding] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<'pending' | 'history'>('pending');

  const token = localStorage.getItem('skora_token');
  const headers = { Authorization: `Bearer ${token}` };

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const [pendingRes, historyRes, statsRes] = await Promise.all([
        axios.get('/api/v1/approvals/pending', { headers }),
        axios.get('/api/v1/approvals', { headers }),
        axios.get('/api/v1/approvals/stats', { headers }),
      ]);
      setPending(pendingRes.data);
      setHistory(historyRes.data);
      setStats(statsRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDecision = async (candidateId: string, decision: 'APPROUVE' | 'REJETE') => {
    setDeciding(candidateId);
    try {
      await axios.post('/api/v1/approvals', {
        candidateId,
        decision,
        comments: comments[candidateId] || '',
      }, { headers });
      setComments(prev => { const n = { ...prev }; delete n[candidateId]; return n; });
      await fetchData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Erreur');
    } finally {
      setDeciding(null);
    }
  };

  const filteredPending = pending.filter(c =>
    `${c.firstName} ${c.lastName} ${c.position}`.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <div className="placeholder-page"><p>{t('loading')}</p></div>;

  return (
    <div className="module-page approval-page">
      <div className="module-header">
        <div>
          <h2><CheckCircle size={24} style={{ verticalAlign: 'middle', marginRight: 8 }} />Approbations</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Validez ou rejetez les candidatures en attente</p>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="eval-summary">
          <div className="eval-summary-card" style={{ borderTopColor: '#f59e0b' }}>
            <span className="eval-summary-value" style={{ color: '#f59e0b' }}>{stats.pending}</span>
            <span className="eval-summary-label">En attente</span>
          </div>
          <div className="eval-summary-card" style={{ borderTopColor: '#10b981' }}>
            <span className="eval-summary-value" style={{ color: '#10b981' }}>{stats.approved}</span>
            <span className="eval-summary-label">Approuvés</span>
          </div>
          <div className="eval-summary-card" style={{ borderTopColor: '#ef4444' }}>
            <span className="eval-summary-value" style={{ color: '#ef4444' }}>{stats.rejected}</span>
            <span className="eval-summary-label">Rejetés</span>
          </div>
          <div className="eval-summary-card">
            <span className="eval-summary-value">{stats.total}</span>
            <span className="eval-summary-label">Total décisions</span>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="approval-tabs">
        <button className={`approval-tab ${tab === 'pending' ? 'active' : ''}`} onClick={() => setTab('pending')}>
          <Clock size={16} /> En attente ({pending.length})
        </button>
        <button className={`approval-tab ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>
          <CheckCircle size={16} /> Historique ({history.length})
        </button>
      </div>

      {tab === 'pending' && (
        <>
          <div className="search-bar" style={{ marginBottom: 16 }}>
            <Search size={18} />
            <input placeholder="Rechercher un candidat..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>

          {filteredPending.length === 0 ? (
            <div className="empty-state" style={{ padding: 60 }}>
              <CheckCircle size={48} />
              <p>Aucun candidat en attente de validation</p>
            </div>
          ) : (
            <div className="approval-list">
              {filteredPending.map(c => {
                const rec = c.lastRecommendation ? REC_LABELS[c.lastRecommendation] : null;
                return (
                  <div key={c.id} className="approval-card">
                    <div className="approval-card-header">
                      <div className="approval-card-info">
                        <div className="approval-card-avatar">
                          {c.firstName.charAt(0)}{c.lastName.charAt(0)}
                        </div>
                        <div>
                          <h4>{c.firstName} {c.lastName}</h4>
                          <p className="approval-card-position">{c.position}</p>
                          <span className="approval-card-date">
                            Candidature du {new Date(c.createdAt).toLocaleDateString('fr-FR')}
                          </span>
                        </div>
                      </div>
                      <div className="approval-card-scores">
                        {c.aiScore !== null && (
                          <div className="approval-score-badge">
                            <Star size={14} /> IA: {c.aiScore}%
                          </div>
                        )}
                        {c.avgScore !== null && (
                          <div className="approval-score-badge">
                            <Star size={14} /> Éval: {c.avgScore}/5
                          </div>
                        )}
                        {c.evalCount > 0 && (
                          <span className="eval-count-badge">{c.evalCount} éval.</span>
                        )}
                        {rec && (
                          <span className="approval-rec-badge" style={{ color: rec.color, background: `${rec.color}15` }}>
                            {rec.label}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="approval-card-actions">
                      <input
                        type="text"
                        placeholder="Commentaire (optionnel)..."
                        value={comments[c.id] || ''}
                        onChange={e => setComments(prev => ({ ...prev, [c.id]: e.target.value }))}
                        className="approval-comment-input"
                      />
                      <div className="approval-btns">
                        <button
                          className="approval-btn approve"
                          onClick={() => handleDecision(c.id, 'APPROUVE')}
                          disabled={deciding === c.id}
                        >
                          <ThumbsUp size={16} /> {deciding === c.id ? '...' : 'Approuver'}
                        </button>
                        <button
                          className="approval-btn reject"
                          onClick={() => handleDecision(c.id, 'REJETE')}
                          disabled={deciding === c.id}
                        >
                          <ThumbsDown size={16} /> {deciding === c.id ? '...' : 'Rejeter'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'history' && (
        <div className="approval-history-list">
          {history.length === 0 ? (
            <div className="empty-state" style={{ padding: 60 }}>
              <Clock size={48} />
              <p>Aucune décision enregistrée</p>
            </div>
          ) : (
            history.map(a => (
              <div key={a.id} className="approval-history-card">
                <div className="approval-history-icon" style={{
                  background: a.decision === 'APPROUVE' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
                  color: a.decision === 'APPROUVE' ? '#10b981' : '#ef4444',
                }}>
                  {a.decision === 'APPROUVE' ? <CheckCircle size={20} /> : <XCircle size={20} />}
                </div>
                <div className="approval-history-info">
                  <strong>{a.candidateName}</strong> — {a.candidatePosition}
                  <span className="approval-history-meta">
                    par {a.decidedByName || 'RH'} le {new Date(a.createdAt).toLocaleDateString('fr-FR')}
                  </span>
                  {a.comments && <p className="approval-history-comment"><MessageSquare size={12} /> {a.comments}</p>}
                </div>
                <span className={`status-pill ${a.decision === 'APPROUVE' ? 'completed' : 'rejected'}`}>
                  {a.decision === 'APPROUVE' ? 'Approuvé' : 'Rejeté'}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
