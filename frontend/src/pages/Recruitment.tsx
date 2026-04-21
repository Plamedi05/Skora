import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { useTheme } from '../context/ThemeContext';
import { Plus, Search, X, ChevronRight, Ban, Eye, Edit2, Trash2, BarChart3, List, LayoutGrid, Upload, FileText } from 'lucide-react';

interface Candidate {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  position: string;
  status: string;
  aiScore: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt?: string;
  history?: { action: string; oldValue: string; newValue: string; date: string }[];
}

interface PipelineStats {
  pipeline: Record<string, number>;
  total: number;
}

const STATUSES = ['NOUVEAU', 'EN_EVALUATION', 'PRE_QUALIFIE', 'EN_ATTENTE_VALIDATION', 'EMBAUCHE', 'REJETE'];

const statusColors: Record<string, string> = {
  NOUVEAU: '#7c3aed',
  EN_EVALUATION: '#f59e0b',
  PRE_QUALIFIE: '#3b82f6',
  EN_ATTENTE_VALIDATION: '#8b5cf6',
  EMBAUCHE: '#10b981',
  REJETE: '#ef4444',
};

const statusLabels: Record<string, Record<string, string>> = {
  fr: {
    NOUVEAU: 'Nouveau',
    EN_EVALUATION: 'En évaluation',
    PRE_QUALIFIE: 'Pré-qualifié',
    EN_ATTENTE_VALIDATION: 'En attente',
    EMBAUCHE: 'Embauché',
    REJETE: 'Rejeté',
  },
  en: {
    NOUVEAU: 'New',
    EN_EVALUATION: 'Under review',
    PRE_QUALIFIE: 'Pre-qualified',
    EN_ATTENTE_VALIDATION: 'Pending',
    EMBAUCHE: 'Hired',
    REJETE: 'Rejected',
  },
};

type ViewMode = 'list' | 'pipeline';

export const RecruitmentPage: React.FC = () => {
  const { t, language } = useTheme();
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [pipelineStats, setPipelineStats] = useState<PipelineStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('pipeline');
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [editForm, setEditForm] = useState({ firstName: '', lastName: '', email: '', position: '', notes: '' });
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', position: '', notes: '', resumeText: '' });
  const [cvFileName, setCvFileName] = useState<string | null>(null);
  const [allowedTransitions, setAllowedTransitions] = useState<string[]>([]);

  const token = localStorage.getItem('skora_token');
  const headers = { Authorization: `Bearer ${token}` };

  const fetchCandidates = useCallback(async () => {
    try {
      const params: any = {};
      if (filterStatus) params.status = filterStatus;
      if (search) params.search = search;
      const res = await axios.get('/api/v1/recruitment/candidates', { headers, params });
      setCandidates(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filterStatus, search]);

  const fetchPipeline = async () => {
    try {
      const res = await axios.get('/api/v1/recruitment/pipeline', { headers });
      setPipelineStats(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchTransitions = async (id: string) => {
    try {
      const res = await axios.get(`/api/v1/recruitment/candidates/${id}/transitions`, { headers });
      setAllowedTransitions(res.data.allowedTransitions);
    } catch (err) {
      setAllowedTransitions([]);
    }
  };

  const fetchCandidateDetail = async (id: string) => {
    try {
      const res = await axios.get(`/api/v1/recruitment/candidates/${id}`, { headers });
      setSelectedCandidate(res.data);
      setEditForm({
        firstName: res.data.firstName,
        lastName: res.data.lastName,
        email: res.data.email,
        position: res.data.position,
        notes: res.data.notes || '',
      });
      fetchTransitions(id);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchCandidates();
    fetchPipeline();
  }, [fetchCandidates]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axios.post('/api/v1/recruitment/candidates', form, { headers });
      setForm({ firstName: '', lastName: '', email: '', position: '', notes: '', resumeText: '' });
      setCvFileName(null);
      setShowForm(false);
      fetchCandidates();
      fetchPipeline();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Erreur');
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCandidate) return;
    try {
      await axios.put(`/api/v1/recruitment/candidates/${selectedCandidate.id}`, editForm, { headers });
      setEditMode(false);
      fetchCandidateDetail(selectedCandidate.id);
      fetchCandidates();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Erreur');
    }
  };

  const handleTransition = async (candidateId: string, newStatus: string) => {
    try {
      await axios.patch(`/api/v1/recruitment/candidates/${candidateId}/status`, { status: newStatus }, { headers });
      fetchCandidates();
      fetchPipeline();
      if (selectedCandidate?.id === candidateId) {
        fetchCandidateDetail(candidateId);
      }
    } catch (err: any) {
      alert(err.response?.data?.error || 'Erreur de transition');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(language === 'fr' ? 'Supprimer ce candidat ?' : 'Delete this candidate?')) return;
    try {
      await axios.delete(`/api/v1/recruitment/candidates/${id}`, { headers });
      setSelectedCandidate(null);
      fetchCandidates();
      fetchPipeline();
    } catch (err) {
      console.error(err);
    }
  };

  const filtered = candidates.filter(
    (c) =>
      c.firstName.toLowerCase().includes(search.toLowerCase()) ||
      c.lastName.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <div className="placeholder-page"><p>{t('loading')}</p></div>;

  return (
    <div className="module-page recruitment-page">
      {/* Header */}
      <div className="module-header">
        <h2>{t('recruitment')}</h2>
        <div className="header-actions">
          <div className="view-toggle">
            <button className={`toggle-btn ${viewMode === 'pipeline' ? 'active' : ''}`} onClick={() => setViewMode('pipeline')} title="Pipeline">
              <LayoutGrid size={18} />
            </button>
            <button className={`toggle-btn ${viewMode === 'list' ? 'active' : ''}`} onClick={() => setViewMode('list')} title="Liste">
              <List size={18} />
            </button>
          </div>
          <button className="primary-btn" onClick={() => setShowForm(!showForm)}>
            {showForm ? <X size={18} /> : <Plus size={18} />}
            <span>{showForm ? (language === 'fr' ? 'Annuler' : 'Cancel') : (language === 'fr' ? 'Nouveau candidat' : 'New candidate')}</span>
          </button>
        </div>
      </div>

      {/* Pipeline Stats Bar */}
      {pipelineStats && (
        <div className="pipeline-stats">
          <div className="pipeline-stat-item" style={{ borderColor: '#7c3aed' }}>
            <BarChart3 size={16} />
            <span>{language === 'fr' ? 'Total' : 'Total'}: <strong>{pipelineStats.total}</strong></span>
          </div>
          {STATUSES.filter(s => s !== 'REJETE').map(s => (
            <div
              key={s}
              className={`pipeline-stat-item ${filterStatus === s ? 'active' : ''}`}
              style={{ borderColor: statusColors[s] }}
              onClick={() => setFilterStatus(filterStatus === s ? '' : s)}
            >
              <span style={{ color: statusColors[s] }}>{statusLabels[language]?.[s]}</span>
              <strong>{pipelineStats.pipeline[s] || 0}</strong>
            </div>
          ))}
        </div>
      )}

      {/* Form */}
      {showForm && (
        <form className="module-form" onSubmit={handleCreate}>
          <div className="form-row">
            <input placeholder={language === 'fr' ? 'Prénom' : 'First name'} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required />
            <input placeholder={language === 'fr' ? 'Nom' : 'Last name'} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required />
          </div>
          <div className="form-row">
            <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            <input placeholder={language === 'fr' ? 'Poste' : 'Position'} value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} />
          </div>
          <div className="form-row">
            <textarea
              placeholder={language === 'fr' ? 'Notes (optionnel)' : 'Notes (optional)'}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              rows={2}
              style={{ flex: 1, resize: 'vertical' }}
            />
          </div>
          {/* CV Upload */}
          <div className="form-row" style={{ flexDirection: 'column', gap: 8 }}>
            <label style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              {language === 'fr' ? 'CV du candidat (optionnel)' : "Candidate's CV (optional)"}
            </label>
            <label className="cv-upload-label">
              <Upload size={16} />
              <span>{cvFileName || (language === 'fr' ? 'Choisir un fichier (.txt, .pdf)' : 'Choose a file (.txt, .pdf)')}</span>
              <input
                type="file"
                accept=".txt,.pdf,.doc,.docx"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setCvFileName(file.name);
                  const reader = new FileReader();
                  reader.onload = (ev) => {
                    const text = ev.target?.result as string;
                    setForm(f => ({ ...f, resumeText: text || '' }));
                  };
                  reader.readAsText(file, 'UTF-8');
                }}
              />
            </label>
            {form.resumeText && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                <FileText size={14} />
                <span>{language === 'fr' ? `${form.resumeText.length} caractères extraits` : `${form.resumeText.length} characters extracted`}</span>
                <button type="button" style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444' }}
                  onClick={() => { setForm(f => ({ ...f, resumeText: '' })); setCvFileName(null); }}>
                  <X size={14} />
                </button>
              </div>
            )}
            {form.resumeText === '' && cvFileName && (
              <p style={{ fontSize: '0.8rem', color: '#f59e0b', margin: 0 }}>
                {language === 'fr' ? '⚠️ Le fichier PDF ne peut pas être lu directement. Collez le texte du CV ci-dessous :' : '⚠️ PDF cannot be read directly. Paste the CV text below:'}
              </p>
            )}
            <textarea
              placeholder={language === 'fr' ? 'Texte du CV (collez ici si PDF non lisible)…' : 'CV text (paste here if PDF unreadable)…'}
              value={form.resumeText}
              onChange={(e) => setForm({ ...form, resumeText: e.target.value })}
              rows={4}
              style={{ resize: 'vertical', fontSize: '0.82rem', fontFamily: 'monospace' }}
            />
          </div>
          <button type="submit" className="primary-btn">{language === 'fr' ? 'Créer le candidat' : 'Create candidate'}</button>
        </form>
      )}

      {/* Search */}
      <div className="search-bar">
        <Search size={18} />
        <input
          placeholder={language === 'fr' ? 'Rechercher un candidat...' : 'Search a candidate...'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {filterStatus && (
          <button className="clear-filter" onClick={() => setFilterStatus('')}>
            <X size={14} /> {statusLabels[language]?.[filterStatus]}
          </button>
        )}
      </div>

      {/* =============== PIPELINE VIEW (Kanban) =============== */}
      {viewMode === 'pipeline' && (
        <div className="kanban-board">
          {STATUSES.filter(s => s !== 'REJETE').map((status) => {
            const cards = filtered.filter((c) => c.status === status);
            return (
              <div className="kanban-column" key={status}>
                <div className="kanban-column-header" style={{ borderTopColor: statusColors[status] }}>
                  <span className="kanban-title">{statusLabels[language]?.[status]}</span>
                  <span className="kanban-count">{cards.length}</span>
                </div>
                <div className="kanban-cards">
                  {cards.map((c) => (
                    <div className="kanban-card" key={c.id} onClick={() => fetchCandidateDetail(c.id)}>
                      <div className="kanban-card-name">{c.firstName} {c.lastName}</div>
                      <div className="kanban-card-position">{c.position}</div>
                      {c.aiScore !== null && (
                        <div className="kanban-card-score">
                          IA: <strong>{c.aiScore}/100</strong>
                        </div>
                      )}
                    </div>
                  ))}
                  {cards.length === 0 && (
                    <div className="kanban-empty">{language === 'fr' ? 'Vide' : 'Empty'}</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* =============== LIST VIEW =============== */}
      {viewMode === 'list' && (
        <>
          {filtered.length === 0 ? (
            <div className="empty-state">
              <p>{language === 'fr' ? 'Aucun candidat trouvé.' : 'No candidates found.'}</p>
            </div>
          ) : (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{language === 'fr' ? 'Nom' : 'Name'}</th>
                    <th>Email</th>
                    <th>{language === 'fr' ? 'Poste' : 'Position'}</th>
                    <th>{language === 'fr' ? 'Statut' : 'Status'}</th>
                    <th>Score IA</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((c) => (
                    <tr key={c.id}>
                      <td className="name-cell">{c.firstName} {c.lastName}</td>
                      <td>{c.email}</td>
                      <td>{c.position}</td>
                      <td>
                        <span className="status-pill" style={{ backgroundColor: `${statusColors[c.status]}20`, color: statusColors[c.status] }}>
                          {statusLabels[language]?.[c.status] || c.status}
                        </span>
                      </td>
                      <td>{c.aiScore !== null ? `${c.aiScore}/100` : '—'}</td>
                      <td className="actions-cell">
                        <button className="icon-btn" onClick={() => fetchCandidateDetail(c.id)} title={language === 'fr' ? 'Voir' : 'View'}>
                          <Eye size={16} />
                        </button>
                        <button className="delete-btn" onClick={() => handleDelete(c.id)}>
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* =============== MODALE DETAIL CANDIDAT =============== */}
      {selectedCandidate && (
        <div className="modal-overlay" onClick={() => { setSelectedCandidate(null); setEditMode(false); }}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editMode ? (language === 'fr' ? 'Modifier le candidat' : 'Edit candidate') : `${selectedCandidate.firstName} ${selectedCandidate.lastName}`}</h3>
              <button className="modal-close" onClick={() => { setSelectedCandidate(null); setEditMode(false); }}>
                <X size={20} />
              </button>
            </div>

            {!editMode ? (
              <>
                {/* Vue détail */}
                <div className="detail-grid">
                  <div className="detail-item">
                    <span className="detail-label">Email</span>
                    <span>{selectedCandidate.email}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">{language === 'fr' ? 'Poste' : 'Position'}</span>
                    <span>{selectedCandidate.position}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">{language === 'fr' ? 'Statut' : 'Status'}</span>
                    <span className="status-pill" style={{ backgroundColor: `${statusColors[selectedCandidate.status]}20`, color: statusColors[selectedCandidate.status] }}>
                      {statusLabels[language]?.[selectedCandidate.status]}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Score IA</span>
                    <span>{selectedCandidate.aiScore !== null ? `${selectedCandidate.aiScore}/100` : '—'}</span>
                  </div>
                </div>

                {selectedCandidate.notes && (
                  <div className="detail-notes">
                    <span className="detail-label">Notes</span>
                    <p>{selectedCandidate.notes}</p>
                  </div>
                )}

                {/* Actions pipeline */}
                {allowedTransitions.length > 0 && (
                  <div className="transition-actions">
                    <span className="detail-label">{language === 'fr' ? 'Actions pipeline' : 'Pipeline actions'}</span>
                    <div className="transition-buttons">
                      {allowedTransitions.map((s) => (
                        <button
                          key={s}
                          className={`transition-btn ${s === 'REJETE' ? 'reject' : 'advance'}`}
                          onClick={() => handleTransition(selectedCandidate.id, s)}
                        >
                          {s === 'REJETE' ? <Ban size={14} /> : <ChevronRight size={14} />}
                          {statusLabels[language]?.[s]}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Historique */}
                {selectedCandidate.history && selectedCandidate.history.length > 0 && (
                  <div className="detail-history">
                    <span className="detail-label">{language === 'fr' ? 'Historique' : 'History'}</span>
                    <div className="history-list">
                      {selectedCandidate.history.map((h, i) => (
                        <div className="history-item" key={i}>
                          <span className="history-action">{h.action}</span>
                          {h.oldValue && <span className="history-value">{h.oldValue} → {h.newValue}</span>}
                          <span className="history-date">{new Date(h.date).toLocaleString(language === 'fr' ? 'fr-FR' : 'en-US')}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="modal-footer">
                  <button className="primary-btn" onClick={() => setEditMode(true)}>
                    <Edit2 size={16} /> {language === 'fr' ? 'Modifier' : 'Edit'}
                  </button>
                  <button className="delete-btn-full" onClick={() => handleDelete(selectedCandidate.id)}>
                    <Trash2 size={16} /> {language === 'fr' ? 'Supprimer' : 'Delete'}
                  </button>
                </div>
              </>
            ) : (
              /* Vue édition */
              <form onSubmit={handleUpdate} className="edit-form">
                <div className="form-row">
                  <input placeholder={language === 'fr' ? 'Prénom' : 'First name'} value={editForm.firstName} onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })} required />
                  <input placeholder={language === 'fr' ? 'Nom' : 'Last name'} value={editForm.lastName} onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })} required />
                </div>
                <div className="form-row">
                  <input type="email" placeholder="Email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} required />
                  <input placeholder={language === 'fr' ? 'Poste' : 'Position'} value={editForm.position} onChange={(e) => setEditForm({ ...editForm, position: e.target.value })} />
                </div>
                <textarea
                  placeholder="Notes"
                  value={editForm.notes}
                  onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                  rows={3}
                />
                <div className="modal-footer">
                  <button type="submit" className="primary-btn">{language === 'fr' ? 'Sauvegarder' : 'Save'}</button>
                  <button type="button" className="secondary-btn" onClick={() => setEditMode(false)}>{language === 'fr' ? 'Annuler' : 'Cancel'}</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
