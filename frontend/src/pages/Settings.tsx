import React from 'react';
import { useTheme } from '../context/ThemeContext';
import { Moon, Sun, Globe } from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const { theme, language, toggleTheme, setLanguage, t } = useTheme();

  return (
    <div className="settings-page">
      <h2>{t('settingsTitle')}</h2>

      <div className="settings-section">
        <h3>{t('appearance')}</h3>
        <div className="setting-row">
          <div className="setting-label">
            {theme === 'dark' ? <Moon size={20} /> : <Sun size={20} />}
            <span>{theme === 'dark' ? t('darkMode') : t('lightMode')}</span>
          </div>
          <label className="toggle-switch">
            <input
              type="checkbox"
              checked={theme === 'dark'}
              onChange={toggleTheme}
            />
            <span className="toggle-slider"></span>
          </label>
        </div>
      </div>

      <div className="settings-section">
        <h3>{t('general')}</h3>
        <div className="setting-row">
          <div className="setting-label">
            <Globe size={20} />
            <span>{t('language')}</span>
          </div>
          <select
            className="lang-select"
            value={language}
            onChange={(e) => setLanguage(e.target.value as 'fr' | 'en')}
          >
            <option value="fr">{t('french')}</option>
            <option value="en">{t('english')}</option>
          </select>
        </div>
      </div>
    </div>
  );
};
