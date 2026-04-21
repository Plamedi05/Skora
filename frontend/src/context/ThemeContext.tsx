import React, { createContext, useContext, useState, useEffect } from 'react';

type Theme = 'light' | 'dark';
type Language = 'fr' | 'en';

interface ThemeContextType {
  theme: Theme;
  language: Language;
  toggleTheme: () => void;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const translations: Record<Language, Record<string, string>> = {
  fr: {
    dashboard: 'Tableau de bord',
    recruitment: 'Recrutement',
    employees: 'Employés',
    documents: 'Documents',
    evaluations: 'Évaluations',
    approvals: 'Approbations',
    onboarding: 'Onboarding',
    turnover: 'Turnover',
    notifications: 'Notifications',
    settings: 'Paramètres',
    logout: 'Déconnexion',
    hello: 'Bonjour',
    totalCandidates: 'Total Candidats',
    hired: 'Embauchés',
    rejected: 'Refusés',
    conversionRate: 'Taux de conversion',
    avgScore: 'Score moyen',
    loading: 'Chargement...',
    darkMode: 'Mode sombre',
    lightMode: 'Mode clair',
    language: 'Langue',
    french: 'Français',
    english: 'Anglais',
    appearance: 'Apparence',
    general: 'Général',
    settingsTitle: 'Paramètres',
    rhSpace: 'Espace RH',
    chatbot: 'Chatbot',
  },
  en: {
    dashboard: 'Dashboard',
    recruitment: 'Recruitment',
    employees: 'Employees',
    documents: 'Documents',
    evaluations: 'Evaluations',
    approvals: 'Approvals',
    onboarding: 'Onboarding',
    turnover: 'Turnover',
    notifications: 'Notifications',
    settings: 'Settings',
    logout: 'Logout',
    hello: 'Hello',
    totalCandidates: 'Total Candidates',
    hired: 'Hired',
    rejected: 'Rejected',
    conversionRate: 'Conversion Rate',
    avgScore: 'Average Score',
    loading: 'Loading...',
    darkMode: 'Dark mode',
    lightMode: 'Light mode',
    language: 'Language',
    french: 'French',
    english: 'English',
    appearance: 'Appearance',
    general: 'General',
    settingsTitle: 'Settings',
    rhSpace: 'HR Space',
    chatbot: 'Chatbot',
  },
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<Theme>(() => {
    return (localStorage.getItem('skora_theme') as Theme) || 'light';
  });
  const [language, setLang] = useState<Language>(() => {
    return (localStorage.getItem('skora_lang') as Language) || 'fr';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('skora_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('skora_lang', language);
  }, [language]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  };

  const setLanguage = (lang: Language) => {
    setLang(lang);
  };

  const t = (key: string): string => {
    return translations[language][key] || key;
  };

  return (
    <ThemeContext.Provider value={{ theme, language, toggleTheme, setLanguage, t }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
