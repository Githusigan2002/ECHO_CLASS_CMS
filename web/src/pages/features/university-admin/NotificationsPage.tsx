import React, { useState } from 'react';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { adminDataService, type NotificationItem } from '../../../services/adminDataService';

const typeColors: Record<string, string> = { Info: '#1E3A5F', Warning: '#B45309', Success: '#15803D', Error: '#B91C1C' };
const typeIcons:  Record<string, string> = { Info: '', Warning: '', Success: '', Error: '' };
const catIcons:   Record<string, string> = { System: '', Security: '', Academic: '', Attendance: '', Assignment: '' };

export const NotificationsPage: React.FC = () => {
  const [notifications, setNotifications] = useState<NotificationItem[]>(() => adminDataService.getNotifications());
  const [filterType, setFT] = useState('All');

  const filtered = filterType === 'All' ? notifications : notifications.filter(n => n.type === filterType || n.category === filterType);

  const markAllRead = () => {
    const updated = notifications.map(n => ({ ...n, read: true }));
    setNotifications(updated);
    adminDataService.saveNotifications(updated);
  };

  const markRead = (id: string) => {
    const updated = notifications.map(n => n.id === id ? { ...n, read: true } : n);
    setNotifications(updated);
    adminDataService.saveNotifications(updated);
  };

  const deleteItem = (id: string) => {
    const updated = notifications.filter(n => n.id !== id);
    setNotifications(updated);
    adminDataService.saveNotifications(updated);
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <AdminLayout title="Notifications">
      <div className="ent-page">
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Communications</span><span className="ent-breadcrumb-sep">›</span><span>Notifications</span>
            </div>
            <div className="ent-page-title">Notifications</div>
            <div className="ent-page-subtitle">System alerts, security events, and academic notifications</div>
          </div>
          {unreadCount > 0 && (
            <button className="ent-secondary-btn" onClick={markAllRead}>Mark All Read ({unreadCount})</button>
          )}
        </div>

        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {[
            { label: 'Total',    value: notifications.length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Unread',   value: unreadCount, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Security', value: notifications.filter(n => n.category === 'Security').length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Academic', value: notifications.filter(n => n.category === 'Academic').length, color: '#334155', bg: '#f1f5f9', icon: '' },
          ].map(s => (
            <div key={s.label} className="ent-stat-card">
              <div className="ent-stat-accent" style={{ background: s.color }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div><div className="ent-stat-label">{s.label}</div><div className="ent-stat-value" style={{ marginTop: 6 }}>{s.value}</div></div>
                <div className="ent-stat-icon" style={{ background: s.bg, fontSize: 18 }}>{s.icon}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Filter tabs */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
          {['All','Info','Warning','Success','Error','Security','Academic','Attendance','Assignment'].map(t => (
            <button key={t} onClick={() => setFT(t)}
              className="ent-filter-btn"
              style={{ cursor: 'pointer', background: filterType === t ? 'rgba(30,58,95,0.08)' : 'transparent', color: filterType === t ? '#1E3A5F' : 'var(--text-secondary)', borderColor: filterType === t ? '#1E3A5F' : 'var(--border)' }}>
              {t}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filtered.map(n => (
            <div key={n.id} style={{
              background: n.read ? 'var(--bg-card)' : 'rgba(99,102,241,0.04)',
              border: `1px solid ${n.read ? 'var(--border)' : 'rgba(99,102,241,0.15)'}`,
              borderRadius: 12, padding: '14px 18px',
              display: 'flex', gap: 14, alignItems: 'flex-start',
              transition: 'all 0.15s ease',
            }}>
              <div style={{
                width: 38, height: 38, borderRadius: 10, flexShrink: 0,
                background: `${typeColors[n.type]}15`,
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16,
              }}>
                {typeIcons[n.type]}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4, gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {!n.read && <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#1E3A5F', display: 'inline-block', flexShrink: 0 }} />}
                    <span style={{ fontWeight: n.read ? 500 : 700, fontSize: '0.875rem', color: 'var(--text-primary)' }}>{n.title}</span>
                    <span className="ent-badge" style={{ background: `${typeColors[n.type]}15`, color: typeColors[n.type], fontSize: '0.65rem' }}>{n.type}</span>
                    <span className="ent-badge ent-badge-secondary" style={{ fontSize: '0.65rem' }}>{catIcons[n.category]} {n.category}</span>
                  </div>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', flexShrink: 0 }}>{n.time}</span>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>{n.message}</div>
              </div>
              <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                {!n.read && (
                  <button className="ent-action-btn edit" onClick={() => markRead(n.id)} title="Mark as read" style={{ fontSize: 11 }}></button>
                )}
                <button className="ent-action-btn danger" onClick={() => deleteItem(n.id)} title="Delete">Delete</button>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="ent-empty" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12 }}>
              
              <div className="ent-empty-title">No notifications</div>
              <div className="ent-empty-text">All caught up!</div>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
};
