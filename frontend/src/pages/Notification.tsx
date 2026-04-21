import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useTheme } from '../context/ThemeContext';
import {
  Bell, CheckCircle, Trash2, CheckCheck, Eye,
  AlertTriangle, UserCheck, TrendingDown, ClipboardCheck
} from 'lucide-react';

interface Notification {
  id: string;
  userId: string | null;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  entityId: string | null;
  entityType: string | null;
  createdAt: string;
}

const TYPE_ICONS: Record<string, React.ReactNode> = {
  APPROVAL: <CheckCircle size={18} />,
  TURNOVER_ALERT: <TrendingDown size={18} />,
  ONBOARDING: <UserCheck size={18} />,
  EVALUATION: <ClipboardCheck size={18} />,
  NEW_CANDIDATE: <UserCheck size={18} />,
  APPLICATION_RESPONSE: <CheckCircle size={18} />,
  APPLICATION_UPDATE: <ClipboardCheck size={18} />,
  DEFAULT: <Bell size={18} />,
};

const TYPE_COLORS: Record<string, string> = {
  APPROVAL: '#10b981',
  TURNOVER_ALERT: '#ef4444',
  ONBOARDING: '#3b82f6',
  EVALUATION: '#8b5cf6',
  NEW_CANDIDATE: '#f59e0b',
  APPLICATION_RESPONSE: '#10b981',
  APPLICATION_UPDATE: '#8b5cf6',
  DEFAULT: '#6b7280',
};

export const NotificationPage: React.FC = () => {
  const { t } = useTheme();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const token = localStorage.getItem('skora_token');
  const headers = { Authorization: `Bearer ${token}` };

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const [notifRes, countRes] = await Promise.all([
        axios.get('/api/v1/notifications', { headers }),
        axios.get('/api/v1/notifications/count', { headers }),
      ]);
      setNotifications(notifRes.data);
      setUnreadCount(countRes.data.unread);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (id: string) => {
    try {
      await axios.patch(`/api/v1/notifications/${id}/read`, {}, { headers });
      await fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  const markAllRead = async () => {
    try {
      await axios.patch('/api/v1/notifications/read-all', {}, { headers });
      await fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  const deleteNotif = async (id: string) => {
    try {
      await axios.delete(`/api/v1/notifications/${id}`, { headers });
      await fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  const filtered = filter === 'unread'
    ? notifications.filter(n => !n.isRead)
    : notifications;

  const timeAgo = (date: string) => {
    const diff = Date.now() - new Date(date).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'À l\'instant';
    if (mins < 60) return `Il y a ${mins} min`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `Il y a ${hrs}h`;
    const days = Math.floor(hrs / 24);
    return `Il y a ${days}j`;
  };

  if (loading) return <div className="placeholder-page"><p>{t('loading')}</p></div>;

  return (
    <div className="module-page notification-page">
      <div className="module-header">
        <div>
          <h2><Bell size={24} style={{ verticalAlign: 'middle', marginRight: 8 }} />Notifications</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            {unreadCount > 0 ? `${unreadCount} notification${unreadCount > 1 ? 's' : ''} non lue${unreadCount > 1 ? 's' : ''}` : 'Aucune notification non lue'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button className="primary-btn" onClick={markAllRead}>
            <CheckCheck size={16} /> Tout marquer comme lu
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="onb-filters" style={{ marginBottom: 16 }}>
        <button className={`onb-filter-btn ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>
          <Bell size={14} /> Toutes ({notifications.length})
        </button>
        <button className={`onb-filter-btn ${filter === 'unread' ? 'active' : ''}`} onClick={() => setFilter('unread')}>
          <AlertTriangle size={14} /> Non lues ({unreadCount})
        </button>
      </div>

      {/* Notification list */}
      {filtered.length === 0 ? (
        <div className="empty-state" style={{ padding: 60 }}>
          <Bell size={48} />
          <p>{filter === 'unread' ? 'Aucune notification non lue' : 'Aucune notification'}</p>
        </div>
      ) : (
        <div className="notif-list">
          {filtered.map(n => {
            const icon = TYPE_ICONS[n.type] || TYPE_ICONS.DEFAULT;
            const color = TYPE_COLORS[n.type] || TYPE_COLORS.DEFAULT;
            return (
              <div key={n.id} className={`notif-card ${!n.isRead ? 'unread' : ''}`}>
                <div className="notif-icon" style={{ color, background: `${color}12` }}>
                  {icon}
                </div>
                <div className="notif-content">
                  <div className="notif-title">{n.title}</div>
                  <div className="notif-message">{n.message}</div>
                  <div className="notif-time">{timeAgo(n.createdAt)}</div>
                </div>
                <div className="notif-actions">
                  {!n.isRead && (
                    <button className="notif-action-btn" onClick={() => markAsRead(n.id)} title="Marquer comme lu">
                      <Eye size={16} />
                    </button>
                  )}
                  <button className="notif-action-btn danger" onClick={() => deleteNotif(n.id)} title="Supprimer">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
