# 🚀 SKORA - Roadmap et Vision Produit

Ce document recense l'architecture fonctionnelle cible pour le SaaS RH Intelligent "SKORA". 
SKORA est une plateforme automatisée, intelligente, scalable et pilotée par les données.

## Phase 1 : Fondation & Sécurité (En cours)
- [x] 👤 **1. Gestion des utilisateurs** : Inscription / connexion, rôles, auth sécurisée.
- [ ] 🔐 **16. Sécurité** : Permissions rigoureuses, isolation des données.
- [ ] ☁️ **17. Cloud & synchronisation** : Mise en place de la base de données cloud (Supabase recommandé).
- [ ] 🚀 **18. Déploiement & Scalabilité** : Clean API REST avec Node/Express.

## Phase 2 : Cœur de Recrutement & IA 
- [ ] 📥 **2. Module Recrutement** : Création/gestion de candidats, parsing automatique de CV via IA, matching candidat/poste, pipeline.
- [ ] 🤖 **3. Chatbot intelligent** : Pré-qualification IA, parsing NLP.
- [ ] 🧠 **11. Module IA** (Transverse) : Core IA (OpenAI) pour le parsing, le matching, etc.

## Phase 3 : Évaluation & Décision
- [ ] 📊 **4. Module Évaluation** : Grille de 1 à 5, suggestion IA.
- [ ] ✅ **5. Module Validation RH** : Workflow de décision assisté par IA.

## Phase 4 : Événements, Workflows & Asynchrone (CRITIQUE)
- [ ] 🔄 **7. Workflow Engine** : Gestion des états et transitions automatiques.
- [ ] ⚙️ **9. Gestion des événements** : Architecture Event-Driven (candidate_created, etc.).
- [ ] ⏳ **10. Traitements asynchrones** : Bull/Redis file d'attente pour le scoring IA et la génération de doc.
- [ ] 📄 **6. Génération de documents** : Export PDF, compte rendus dynamiques.
- [ ] 🔔 **8. Notifications** : Emails et alertes temps réel.

## Phase 5 : Rétention & Analytique
- [ ] 👨💼 **12. Onboarding** : Checklist, création employé auto.
- [ ] ⭐ **13. Gestion des talents (9 Box)** : Matrice de performance/potentiel.
- [ ] ⚠️ **14. Analyse du turnover** : Scoring prédictif.
- [ ] 📊 **15. Dashboard & KPI** : Data Viz.
