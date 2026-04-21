import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useTheme } from '../context/ThemeContext';
import {
  Star, ClipboardCheck, Send, Trash2, ChevronDown, ChevronUp,
  Search, Award, ThumbsDown, AlertCircle, User, X
} from 'lucide-react';

interface Candidate {
  id: string;
  firstName: string;
  lastName: string;
  position: string;
  status: string;
  aiScore: number | null;
}

interface CriteriaScore {
  name: string;
  score: number;
  comment: string;
}

interface Evaluation {
  id: string;
  candidateId: string;
  evaluatorId: string;
  evaluatorName: string;
  criteriaScores: CriteriaScore[];
  overallScore: number;
  feedback: string;
  recommendation: string;
  createdAt: string;
}

interface Summary {
  totalEvaluations: number;
  averageScore: number;
  recommendations: { EMBAUCHER: number; A_REVOIR: number; REJETER: number };
}

const DEFAULT_CRITERIA = [
  'Compétences techniques',
  'Communication',
  'Expérience',
  'Motivation',
  'Adéquation culturelle',
];

const RECOMMENDATION_LABELS: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  EMBAUCHER: { label: 'Embaucher', color: '#10b981', icon: <Award size={14} /> },
  A_REVOIR: { label: 'À revoir', color: '#f59e0b', icon: <AlertCircle size={14} /> },
  REJETER: { label: 'Rejeter', color: '#ef4444', icon: <ThumbsDown size={14} /> },
};

export const EvaluationPage: React.FC = () => {
  const { t } = useTheme();
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [candidateEvals, setCandidateEvals] = useState<Evaluation[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [expandedEval, setExpandedEval] = useState<string | null>(null);

  // Form state
  const [criteria, setCriteria] = useState<CriteriaScore[]>(
    DEFAULT_CRITERIA.map(name => ({ name, score: 0, comment: '' }))
  );
  const [feedback, setFeedback] = useState('');
  const [recommendation, setRecommendation] = useState('A_REVOIR');

  const token = localStorage.getItem('skora_token');
  const headers = { Authorization: `Bearer ${token}` };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [candRes, evalRes, sumRes] = await Promise.all([
        axios.get('/api/v1/recruitment/candidates', { headers }),
        axios.get('/api/v1/evaluations', { headers }),
        axios.get('/api/v1/evaluations/summary', { headers }),
      ]);
      setCandidates(candRes.data);
      setEvaluations(evalRes.data);
      setSummary(sumRes.data);
    } catch (err) {
      console.error('Error fetching evaluation data:', err);
    } finally {
      setLoading(false);
    }
  };

  const selectCandidate = async (candidate: Candidate) => {
    setSelectedCandidate(candidate);
    setShowForm(false);
    try {
      const res = await axios.get(`/api/v1/evaluations/candidate/${candidate.id}`, { headers });
      setCandidateEvals(res.data);
    } catch (err) {
      console.error(err);
      setCandidateEvals([]);
    }
  };

  const handleScoreChange = (index: number, score: number) => {
    const updated = [...criteria];
    updated[index].score = score;
    setCriteria(updated);
  };

  const handleCommentChange = (index: number, comment: string) => {
    const updated = [...criteria];
    updated[index].comment = comment;
    setCriteria(updated);
  };

  const handleSubmit = async () => {
    if (!selectedCandidate) return;
    if (criteria.every(c => c.score === 0)) return;

    setSubmitting(true);
    try {
      await axios.post('/api/v1/evaluations', {
        candidateId: selectedCandidate.id,
        criteriaScores: criteria,
        feedback,
        recommendation,
      }, { headers });

      // Reset form
      setCriteria(DEFAULT_CRITERIA.map(name => ({ name, score: 0, comment: '' })));
      setFeedback('');
      setRecommendation('A_REVOIR');
      setShowForm(false);

      // Refresh
      await fetchData();
      await selectCandidate(selectedCandidate);
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.error || 'Erreur lors de la soumission.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (evalId: string) => {
    if (!confirm('Supprimer cette évaluation ?')) return;
    try {
      await axios.delete(`/api/v1/evaluations/${evalId}`, { headers });
      await fetchData();
      if (selectedCandidate) await selectCandidate(selectedCandidate);
    } catch (err) {
      console.error(err);
    }
  };

  const overallScore = criteria.length > 0
    ? Math.round((criteria.reduce((s, c) => s + c.score, 0) / criteria.length) * 10) / 10
    : 0;

  const filteredCandidates = candidates.filter(c =>
    `${c.firstName} ${c.lastName} ${c.position}`.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <div className="placeholder-page"><p>{t('loading')}</p></div>;

  return (
    <div className="module-page evaluation-page">
      <div className="module-header">
        <div>
          <h2><ClipboardCheck size={24} style={{ verticalAlign: 'middle', marginRight: 8 }} />Évaluations</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Évaluez les candidats, donnez un feedback et une recommandation</p>
        </div>
      </div>

      {/* Summary KPIs */}
      {summary && (
        <div className="eval-summary">
          <div className="eval-summary-card">
            <span className="eval-summary-value">{summary.totalEvaluations}</span>
            <span className="eval-summary-label">Évaluations</span>
          </div>
          <div className="eval-summary-card">
            <span className="eval-summary-value">{summary.averageScore}/5</span>
            <span className="eval-summary-label">Score moyen</span>
          </div>
          <div className="eval-summary-card" style={{ borderTopColor: '#10b981' }}>
            <span className="eval-summary-value" style={{ color: '#10b981' }}>{summary.recommendations.EMBAUCHER}</span>
            <span className="eval-summary-label">Embaucher</span>
          </div>
          <div className="eval-summary-card" style={{ borderTopColor: '#f59e0b' }}>
            <span className="eval-summary-value" style={{ color: '#f59e0b' }}>{summary.recommendations.A_REVOIR}</span>
            <span className="eval-summary-label">À revoir</span>
          </div>
          <div className="eval-summary-card" style={{ borderTopColor: '#ef4444' }}>
            <span className="eval-summary-value" style={{ color: '#ef4444' }}>{summary.recommendations.REJETER}</span>
            <span className="eval-summary-label">Rejetés</span>
          </div>
        </div>
      )}

      <div className="eval-layout">
        {/* Left: Candidate list */}
        <div className="eval-candidates-panel">
          <div className="search-bar">
            <Search size={18} />
            <input placeholder="Rechercher un candidat..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>

          <div className="eval-candidates-list">
            {filteredCandidates.length === 0 ? (
              <div className="empty-state" style={{ padding: 30 }}>
                <User size={32} />
                <p>Aucun candidat</p>
              </div>
            ) : (
              filteredCandidates.map(c => {
                const evalCount = evaluations.filter(e => e.candidateId === c.id).length;
                return (
                  <div
                    key={c.id}
                    className={`eval-candidate-card ${selectedCandidate?.id === c.id ? 'active' : ''}`}
                    onClick={() => selectCandidate(c)}
                  >
                    <div className="eval-candidate-info">
                      <span className="eval-candidate-name">{c.firstName} {c.lastName}</span>
                      <span className="eval-candidate-position">{c.position}</span>
                    </div>
                    <div className="eval-candidate-meta">
                      <span className={`status-pill ${c.status === 'EMBAUCHE' ? 'completed' : 'active'}`}>{c.status}</span>
                      {evalCount > 0 && <span className="eval-count-badge">{evalCount} éval.</span>}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Detail & form */}
        <div className="eval-detail-panel">
          {!selectedCandidate ? (
            <div className="empty-state" style={{ padding: 60 }}>
              <ClipboardCheck size={48} />
              <p>Sélectionnez un candidat pour l'évaluer</p>
            </div>
          ) : (
            <>
              <div className="eval-detail-header">
                <div>
                  <h3>{selectedCandidate.firstName} {selectedCandidate.lastName}</h3>
                  <p style={{ color: 'var(--text-muted)' }}>{selectedCandidate.position} — {selectedCandidate.status}</p>
                </div>
                <button className="primary-btn" onClick={() => setShowForm(!showForm)}>
                  {showForm ? <><X size={16} /> Annuler</> : <><Star size={16} /> Nouvelle évaluation</>}
                </button>
              </div>

              {/* Evaluation Form */}
              {showForm && (
                <div className="eval-form">
                  <h4>Critères de notation</h4>
                  {criteria.map((c, i) => (
                    <div key={c.name} className="eval-criteria-row">
                      <div className="eval-criteria-header">
                        <span className="eval-criteria-name">{c.name}</span>
                        <div className="eval-stars">
                          {[1, 2, 3, 4, 5].map(s => (
                            <Star
                              key={s}
                              size={22}
                              className={`eval-star ${s <= c.score ? 'filled' : ''}`}
                              onClick={() => handleScoreChange(i, s)}
                            />
                          ))}
                          <span className="eval-score-label">{c.score}/5</span>
                        </div>
                      </div>
                      <input
                        type="text"
                        placeholder="Commentaire (optionnel)"
                        value={c.comment}
                        onChange={e => handleCommentChange(i, e.target.value)}
                        className="eval-criteria-comment"
                      />
                    </div>
                  ))}

                  <div className="eval-form-section">
                    <label>Feedback global</label>
                    <textarea
                      value={feedback}
                      onChange={e => setFeedback(e.target.value)}
                      placeholder="Points forts, points d'amélioration, observations..."
                      rows={3}
                    />
                  </div>

                  <div className="eval-form-section">
                    <label>Recommandation</label>
                    <div className="eval-recommendation-options">
                      {Object.entries(RECOMMENDATION_LABELS).map(([key, val]) => (
                        <button
                          key={key}
                          className={`eval-rec-btn ${recommendation === key ? 'active' : ''}`}
                          style={{ '--rec-color': val.color } as React.CSSProperties}
                          onClick={() => setRecommendation(key)}
                        >
                          {val.icon} {val.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="eval-form-footer">
                    <div className="eval-preview-score">
                      Score global : <strong>{overallScore}/5</strong>
                    </div>
                    <button
                      className="primary-btn"
                      onClick={handleSubmit}
                      disabled={submitting || criteria.every(c => c.score === 0)}
                    >
                      <Send size={16} /> {submitting ? 'Envoi...' : 'Soumettre l\'évaluation'}
                    </button>
                  </div>
                </div>
              )}

              {/* Past evaluations */}
              <div className="eval-history">
                <h4>Historique des évaluations ({candidateEvals.length})</h4>
                {candidateEvals.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Aucune évaluation pour ce candidat.</p>
                ) : (
                  candidateEvals.map(ev => {
                    const rec = RECOMMENDATION_LABELS[ev.recommendation] || RECOMMENDATION_LABELS.A_REVOIR;
                    const isExpanded = expandedEval === ev.id;
                    return (
                      <div key={ev.id} className="eval-history-card">
                        <div className="eval-history-header" onClick={() => setExpandedEval(isExpanded ? null : ev.id)}>
                          <div className="eval-history-left">
                            <span className="eval-history-score" style={{ color: rec.color }}>{ev.overallScore}/5</span>
                            <span className="eval-history-rec" style={{ background: `${rec.color}15`, color: rec.color }}>
                              {rec.icon} {rec.label}
                            </span>
                          </div>
                          <div className="eval-history-right">
                            <span className="eval-history-evaluator">{ev.evaluatorName || 'RH'}</span>
                            <span className="eval-history-date">{new Date(ev.createdAt).toLocaleDateString('fr-FR')}</span>
                            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="eval-history-details">
                            <div className="eval-criteria-grid">
                              {ev.criteriaScores.map((c, i) => (
                                <div key={i} className="eval-criteria-detail">
                                  <span className="eval-cd-name">{c.name}</span>
                                  <div className="eval-cd-stars">
                                    {[1, 2, 3, 4, 5].map(s => (
                                      <Star key={s} size={14} className={`eval-star-small ${s <= c.score ? 'filled' : ''}`} />
                                    ))}
                                  </div>
                                  {c.comment && <span className="eval-cd-comment">{c.comment}</span>}
                                </div>
                              ))}
                            </div>
                            {ev.feedback && (
                              <div className="eval-feedback-block">
                                <strong>Feedback :</strong>
                                <p>{ev.feedback}</p>
                              </div>
                            )}
                            <button className="delete-btn" onClick={() => handleDelete(ev.id)} style={{ marginTop: 8 }}>
                              <Trash2 size={14} /> Supprimer
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
