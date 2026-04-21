export const aiService = {
  parseResume: async (candidateData: any) => {
    // Simulation d'un traitement asynchrone NLP OpenAI par ex.
    return new Promise((resolve) => {
      setTimeout(() => {
        console.log(`[IA Service] CV analysé pour le candidat ${candidateData.firstName}`);
        resolve({ score: Math.round(Math.random() * 20 + 80), recommendation: 'Fort potentiel' });
      }, 3000);
    });
  }
};
