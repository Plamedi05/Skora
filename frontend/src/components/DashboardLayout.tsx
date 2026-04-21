import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  LayoutDashboard,
  Users,
  FileText,
  Briefcase,
  Settings,
  LogOut,
  ClipboardCheck,
  CheckCircle,
  UserCheck,
  TrendingDown,
  Bell,
  MessageSquare,
} from 'lucide-react';
import './DashboardLayout.css';

export const DashboardLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { t } = useTheme();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/welcome');
  };

  const navItems = [
    { to: '/', icon: <LayoutDashboard size={20} />, label: t('dashboard') },
    { to: '/chatbot', icon: <MessageSquare size={20} />, label: 'Chatbot RH' },
    { to: '/recruitment', icon: <Briefcase size={20} />, label: t('recruitment') },
    { to: '/evaluations', icon: <ClipboardCheck size={20} />, label: t('evaluations') },
    { to: '/approvals', icon: <CheckCircle size={20} />, label: t('approvals') },
    { to: '/onboarding', icon: <UserCheck size={20} />, label: t('onboarding') },
    { to: '/employees', icon: <Users size={20} />, label: t('employees') },
    { to: '/turnover', icon: <TrendingDown size={20} />, label: t('turnover') },
    { to: '/notifications', icon: <Bell size={20} />, label: t('notifications') },
    { to: '/documents', icon: <FileText size={20} />, label: t('documents') },
    { to: '/settings', icon: <Settings size={20} />, label: t('settings') },
  ];

  return (
    <div className="app-layout">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <h1 className="brand-logo">SKORA</h1>
          <span className="rh-badge">{t('rhSpace')}</span>
        </div>

        <nav className="nav-menu">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `nav-item ${isActive ? 'active' : ''}`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button className="logout-btn" onClick={handleLogout}>
            <LogOut size={18} />
            <span>{t('logout')}</span>
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            {/* empty for now, can add breadcrumb */}
          </div>
          <div className="topbar-right">
            <div className="user-greeting">
              <span className="greeting-text">
                {t('hello')}, <strong>{user?.firstName} {user?.lastName}</strong>
              </span>
              <div className="user-avatar">
                {user?.firstName?.charAt(0)}{user?.lastName?.charAt(0)}
              </div>
            </div>
          </div>
        </header>

        <main className="content-wrapper">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
