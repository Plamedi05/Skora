import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { useTheme } from '../context/ThemeContext';
import { FileText as FileIcon, Eye, Printer, X, RefreshCw, Filter } from 'lucide-react';

interface Document {
  id: string;
  title: string;
  type: string;
  entityId: string | null;
  entityType: string | null;
  content: string | null;
  status: string;
  createdAt: string;
}

const statusStyle: Record<string, { bg: string; color: string }> = {
  EN_COURS: { bg: '#f59e0b20', color: '#f59e0b' },
  GENERE: { bg: '#10b98120', color: '#10b981' },
  ERREUR: { bg: '#ef444420', color: '#ef4444' },
};

const typeLabels: Record<string, { fr: string; en: string; icon: string }> = {
  compte_rendu_entretien: { fr: "Compte rendu d'entretien", en: 'Interview Report', icon: '📋' },
  approbation_rh: { fr: 'Approbation RH', en: 'HR Approval', icon: '✅' },
  resume_summary: { fr: 'Résumé CV', en: 'Resume Summary', icon: '📄' },
  rapport: { fr: 'Rapport', en: 'Report', icon: '📊' },
  contrat: { fr: 'Contrat', en: 'Contract', icon: '📝' },
  attestation: { fr: 'Attestation', en: 'Certificate', icon: '🏆' },
};

export const DocumentsPage: React.FC = () => {
  const { t, language } = useTheme();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewDoc, setViewDoc] = useState<Document | null>(null);
  const [filterType, setFilterType] = useState('all');

  const token = localStorage.getItem('skora_token');
  const headers = { Authorization: `Bearer ${token}` };

  const fetchDocuments = useCallback(async () => {
    try {
      const res = await axios.get('/api/v1/documents', { headers });
      setDocuments(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchDocuments(); }, [fetchDocuments]);

  const handleView = async (doc: Document) => {
    try {
      const res = await axios.get(`/api/v1/documents/${doc.id}`, { headers });
      setViewDoc(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handlePrint = (doc: Document) => {
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html><head><title>${doc.title}</title>
      <style>
        body { margin: 0; font-family: 'Segoe UI', sans-serif; }
        .doc-container { max-width: 800px; margin: 0 auto; padding: 40px; color: #1e293b; }
        .doc-header { text-align: center; border-bottom: 3px solid #7c3aed; padding-bottom: 20px; margin-bottom: 30px; }
        .doc-header .logo { font-size: 28px; font-weight: 800; color: #7c3aed; letter-spacing: 2px; }
        .doc-header h1 { font-size: 22px; margin: 10px 0 5px; }
        .doc-header .doc-date, .doc-header .doc-ref { color: #64748b; font-size: 13px; margin: 2px 0; }
        section { margin-bottom: 25px; }
        section h2 { font-size: 16px; color: #7c3aed; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 12px; }
        .info-table { width: 100%; border-collapse: collapse; }
        .info-table td { padding: 8px 12px; border-bottom: 1px solid #f1f5f9; }
        .info-table .label { font-weight: 600; width: 200px; color: #475569; }
        .eval-table { width: 100%; border-collapse: collapse; }
        .eval-table th { background: #7c3aed; color: white; padding: 10px; text-align: left; font-size: 13px; }
        .eval-table td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; font-size: 13px; }
        .eval-table .score { color: #f59e0b; font-size: 15px; }
        .eval-table .score-num { font-weight: 600; color: #7c3aed; }
        .eval-table .total-row td { background: #f8fafc; }
        .feedback-box { background: #f8fafc; border-left: 3px solid #7c3aed; padding: 15px; border-radius: 4px; white-space: pre-wrap; }
        .decision-box { text-align: center; padding: 15px; border-radius: 8px; font-size: 16px; font-weight: 600; }
        .decision-box.embaucher { background: #10b98120; color: #059669; border: 2px solid #10b981; }
        .decision-box.a_revoir { background: #f59e0b20; color: #d97706; border: 2px solid #f59e0b; }
        .decision-box.rejeter { background: #ef444420; color: #dc2626; border: 2px solid #ef4444; }
        .doc-footer { margin-top: 40px; padding-top: 15px; border-top: 1px solid #e2e8f0; text-align: center; color: #94a3b8; font-size: 11px; }
        @media print { body { background: white; } }
      </style>
    </head><body>${doc.content || ''}</body></html>`);
    win.document.close();
    setTimeout(() => win.print(), 300);
  };

  const filteredDocs = filterType === 'all' ? documents : documents.filter((d) => d.type === filterType);

  const uniqueTypes = [...new Set(documents.map((d) => d.type))];

  const stats = {
    total: documents.length,
    generated: documents.filter((d) => d.status === 'GENERE').length,
    pending: documents.filter((d) => d.status === 'EN_COURS').length,
    interviews: documents.filter((d) => d.type === 'compte_rendu_entretien').length,
    approvals: documents.filter((d) => d.type === 'approbation_rh').length,
  };

  if (loading) return <div className="placeholder-page"><p>{t('loading')}</p></div>;

  return (
    <div className="module-page">
      <div className="module-header">
        <h2>{t('documents')}</h2>
        <button className="primary-btn" onClick={() => { setLoading(true); fetchDocuments(); }}>
          <RefreshCw size={18} />
          <span>{language === 'fr' ? 'Actualiser' : 'Refresh'}</span>
        </button>
      </div>

      {/* Stats */}
      <div className="module-stats">
        <div className="stat-card">
          <span className="stat-number">{stats.total}</span>
          <span className="stat-label">{language === 'fr' ? 'Total documents' : 'Total Documents'}</span>
        </div>
        <div className="stat-card">
          <span className="stat-number" style={{ color: '#10b981' }}>{stats.generated}</span>
          <span className="stat-label">{language === 'fr' ? 'Générés' : 'Generated'}</span>
        </div>
        <div className="stat-card">
          <span className="stat-number" style={{ color: '#f59e0b' }}>{stats.pending}</span>
          <span className="stat-label">{language === 'fr' ? 'En cours' : 'Pending'}</span>
        </div>
        <div className="stat-card">
          <span className="stat-number" style={{ color: '#7c3aed' }}>{stats.interviews}</span>
          <span className="stat-label">{language === 'fr' ? 'Comptes rendus' : 'Interview Reports'}</span>
        </div>
        <div className="stat-card">
          <span className="stat-number" style={{ color: '#3b82f6' }}>{stats.approvals}</span>
          <span className="stat-label">{language === 'fr' ? 'Approbations' : 'Approvals'}</span>
        </div>
      </div>

      {/* Filtre par type */}
      {uniqueTypes.length > 1 && (
        <div className="module-filters">
          <Filter size={16} />
          <button className={`filter-btn ${filterType === 'all' ? 'active' : ''}`} onClick={() => setFilterType('all')}>
            {language === 'fr' ? 'Tous' : 'All'}
          </button>
          {uniqueTypes.map((type) => {
            const label = typeLabels[type];
            return (
              <button
                key={type}
                className={`filter-btn ${filterType === type ? 'active' : ''}`}
                onClick={() => setFilterType(type)}
              >
                {label ? `${label.icon} ${language === 'fr' ? label.fr : label.en}` : type}
              </button>
            );
          })}
        </div>
      )}

      {/* Liste des documents */}
      {filteredDocs.length === 0 ? (
        <div className="empty-state">
          <FileIcon size={48} />
          <p>{language === 'fr' ? 'Aucun document généré.' : 'No documents generated.'}</p>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            {language === 'fr'
              ? 'Les documents sont générés automatiquement après chaque évaluation et chaque décision d\'approbation.'
              : 'Documents are generated automatically after each evaluation and each approval decision.'}
          </p>
        </div>
      ) : (
        <div className="doc-grid">
          {filteredDocs.map((doc) => {
            const style = statusStyle[doc.status] || statusStyle.EN_COURS;
            const label = typeLabels[doc.type];
            return (
              <div key={doc.id} className="doc-card">
                <div className="doc-card-header">
                  <span className="doc-type-icon">{label?.icon || '📄'}</span>
                  <span className="status-pill" style={{ backgroundColor: style.bg, color: style.color }}>
                    {doc.status === 'EN_COURS'
                      ? (language === 'fr' ? 'En cours' : 'Processing')
                      : doc.status === 'GENERE'
                        ? (language === 'fr' ? 'Généré' : 'Generated')
                        : doc.status}
                  </span>
                </div>
                <h3 className="doc-card-title">{doc.title}</h3>
                <p className="doc-card-type">
                  {label ? (language === 'fr' ? label.fr : label.en) : doc.type}
                </p>
                <p className="doc-card-date">
                  {new Date(doc.createdAt).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', {
                    day: '2-digit',
                    month: 'long',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
                {doc.status === 'GENERE' && (
                  <div className="doc-card-actions">
                    <button className="action-btn view" onClick={() => handleView(doc)} title={language === 'fr' ? 'Voir' : 'View'}>
                      <Eye size={16} /> {language === 'fr' ? 'Voir' : 'View'}
                    </button>
                    <button className="action-btn print" onClick={() => handleView(doc)} title={language === 'fr' ? 'Imprimer' : 'Print'}>
                      <Printer size={16} /> {language === 'fr' ? 'Imprimer' : 'Print'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de visualisation */}
      {viewDoc && (
        <div className="doc-modal-overlay" onClick={() => setViewDoc(null)}>
          <div className="doc-modal" onClick={(e) => e.stopPropagation()}>
            <div className="doc-modal-toolbar">
              <h3>{viewDoc.title}</h3>
              <div className="doc-modal-btns">
                <button className="action-btn print" onClick={() => handlePrint(viewDoc)}>
                  <Printer size={16} /> {language === 'fr' ? 'Imprimer / PDF' : 'Print / PDF'}
                </button>
                <button className="action-btn close" onClick={() => setViewDoc(null)}>
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="doc-modal-content" dangerouslySetInnerHTML={{ __html: viewDoc.content || '' }} />
          </div>
        </div>
      )}
    </div>
  );
};
