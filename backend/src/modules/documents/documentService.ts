// Génération de documents HTML structurés pour le SaaS RH

function formatDate(date?: string): string {
  const d = date ? new Date(date) : new Date();
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
}

function generateInterviewReport(data: any): { title: string; content: string } {
  const criteria = data.criteriaScores || [];
  const criteriaRows = criteria
    .map((c: any) => `
      <tr>
        <td>${c.name}</td>
        <td class="score">${'★'.repeat(Math.round(c.score))}${'☆'.repeat(5 - Math.round(c.score))}</td>
        <td class="score-num">${c.score}/5</td>
        <td>${c.comment || '—'}</td>
      </tr>
    `)
    .join('');

  const recMap: Record<string, string> = {
    EMBAUCHER: '✅ Recommandé pour embauche',
    A_REVOIR: '🔄 À revoir',
    REJETER: '❌ Non retenu',
  };

  const content = `
    <div class="doc-container">
      <div class="doc-header">
        <div class="logo">SKORA</div>
        <h1>Compte Rendu d'Entretien</h1>
        <p class="doc-date">Date : ${formatDate()}</p>
        <p class="doc-ref">Réf : CR-${data.evaluationId?.slice(0, 8) || 'N/A'}</p>
      </div>

      <section class="info-section">
        <h2>Informations Candidat</h2>
        <table class="info-table">
          <tr><td class="label">Nom complet</td><td>${data.candidateName || 'N/A'}</td></tr>
          <tr><td class="label">Poste visé</td><td>${data.candidatePosition || 'Non spécifié'}</td></tr>
          <tr><td class="label">Score IA initial</td><td>${data.candidateAiScore != null ? data.candidateAiScore + '%' : 'N/A'}</td></tr>
          <tr><td class="label">Évaluateur</td><td>${data.evaluatorName || 'N/A'}</td></tr>
        </table>
      </section>

      <section class="eval-section">
        <h2>Grille d'Évaluation</h2>
        <table class="eval-table">
          <thead>
            <tr>
              <th>Critère</th>
              <th>Note</th>
              <th>Score</th>
              <th>Commentaire</th>
            </tr>
          </thead>
          <tbody>
            ${criteriaRows}
          </tbody>
          <tfoot>
            <tr class="total-row">
              <td><strong>Score Global</strong></td>
              <td class="score">${'★'.repeat(Math.round(data.overallScore || 0))}${'☆'.repeat(5 - Math.round(data.overallScore || 0))}</td>
              <td class="score-num"><strong>${data.overallScore || 0}/5</strong></td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </section>

      <section class="feedback-section">
        <h2>Commentaires & Observations</h2>
        <div class="feedback-box">${data.feedback || 'Aucun commentaire.'}</div>
      </section>

      <section class="decision-section">
        <h2>Avis Final</h2>
        <div class="decision-box ${(data.recommendation || '').toLowerCase()}">
          ${recMap[data.recommendation] || data.recommendation || 'Non spécifié'}
        </div>
      </section>

      <div class="doc-footer">
        <p>Document généré automatiquement par SKORA — Plateforme SaaS RH</p>
        <p>Ce document est confidentiel et destiné uniquement à un usage interne.</p>
      </div>
    </div>
  `;

  return {
    title: `Compte rendu d'entretien — ${data.candidateName || 'Candidat'}`,
    content,
  };
}

function generateApprovalDocument(data: any): { title: string; content: string } {
  const isApproved = data.decision === 'APPROUVE';

  const content = `
    <div class="doc-container">
      <div class="doc-header">
        <div class="logo">SKORA</div>
        <h1>Demande d'Approbation d'Embauche</h1>
        <p class="doc-date">Date : ${formatDate()}</p>
        <p class="doc-ref">Réf : APP-${data.approvalId?.slice(0, 8) || 'N/A'}</p>
      </div>

      <section class="feedback-section">
        <h2>Objet de la Demande</h2>
        <div class="feedback-box">
          Validation finale de l'embauche du candidat <strong>${data.candidateName || 'N/A'}</strong>
          pour le poste de <strong>${data.candidatePosition || 'Non spécifié'}</strong>.
        </div>
      </section>

      <section class="info-section">
        <h2>Informations Candidat</h2>
        <table class="info-table">
          <tr><td class="label">Nom complet</td><td>${data.candidateName || 'N/A'}</td></tr>
          <tr><td class="label">Poste</td><td>${data.candidatePosition || 'Non spécifié'}</td></tr>
          <tr><td class="label">Email</td><td>${data.candidateEmail || 'N/A'}</td></tr>
          <tr><td class="label">Score évaluation</td><td>${data.evalScore != null ? data.evalScore + '/5' : 'N/A'}</td></tr>
          <tr><td class="label">Recommandation</td><td>${data.lastRecommendation || 'N/A'}</td></tr>
        </table>
      </section>

      <section class="info-section">
        <h2>Conditions d'Embauche Proposées</h2>
        <table class="info-table">
          <tr><td class="label">Type de contrat</td><td>${data.contractType || 'CDI'}</td></tr>
          <tr><td class="label">Département</td><td>${data.department || 'À définir'}</td></tr>
          <tr><td class="label">Date de début prévue</td><td>${formatDate(data.startDate)}</td></tr>
          <tr><td class="label">Salaire proposé</td><td>${data.salary || 'Selon grille salariale'}</td></tr>
          <tr><td class="label">Primes</td><td>${data.bonuses || 'Selon politique entreprise'}</td></tr>
          <tr><td class="label">Avantages</td><td>${data.benefits || 'Mutuelle, tickets restaurant, télétravail'}</td></tr>
        </table>
      </section>

      <section class="decision-section">
        <h2>Décision RH</h2>
        <div class="decision-box ${isApproved ? 'embaucher' : 'rejeter'}">
          ${isApproved ? '✅ APPROUVÉ — Demande validée, embauche autorisée' : '❌ REJETÉ — Demande non validée'}
        </div>
      </section>

      ${data.comments ? `
      <section class="feedback-section">
        <h2>Commentaires du Décideur</h2>
        <div class="feedback-box">${data.comments}</div>
      </section>
      ` : ''}

      <section class="info-section">
        <h2>Traçabilité & Validation</h2>
        <table class="info-table">
          <tr><td class="label">Décidé par</td><td>${data.decidedByName || 'N/A'}</td></tr>
          <tr><td class="label">Date de décision</td><td>${formatDate()}</td></tr>
          <tr><td class="label">Statut du dossier</td><td>${isApproved ? 'EMBAUCHE' : 'REJETE'}</td></tr>
        </table>
      </section>

      <div class="doc-footer">
        <p>Document généré automatiquement par SKORA — Plateforme SaaS RH</p>
        <p>Ce document est confidentiel et destiné uniquement à un usage interne.</p>
      </div>
    </div>
  `;

  return {
    title: `Demande d'approbation — ${data.candidateName || 'Candidat'} (${isApproved ? 'Approuvée' : 'Rejetée'})`,
    content,
  };
}

function generateGenericDocument(type: string, data: any): { title: string; content: string } {
  const content = `
    <div class="doc-container">
      <div class="doc-header">
        <div class="logo">SKORA</div>
        <h1>${data.title || 'Document RH'}</h1>
        <p class="doc-date">Date : ${formatDate()}</p>
      </div>
      <section class="info-section">
        <h2>Détails</h2>
        <p>Type : ${type}</p>
        <p>Document généré automatiquement.</p>
      </section>
      <div class="doc-footer">
        <p>Document généré automatiquement par SKORA — Plateforme SaaS RH</p>
      </div>
    </div>
  `;
  return { title: data.title || `Document ${type}`, content };
}

export const documentService = {
  generateReport: async (type: string, data: any): Promise<{ title: string; content: string }> => {
    console.log(`[Document Service] Génération du document de type '${type}'...`);

    switch (type) {
      case 'compte_rendu_entretien':
        return generateInterviewReport(data);
      case 'approbation_rh':
        return generateApprovalDocument(data);
      default:
        return generateGenericDocument(type, data);
    }
  },
};
