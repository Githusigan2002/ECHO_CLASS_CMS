import React, { useState } from 'react';
import { LecturerLayout } from '../../../layouts/LecturerLayout';
import { lecturerPortalDataService, type LecturerNotification } from '../../../services/lecturerPortalDataService';
import { IconAnnouncement } from '../../../components/common/Icons';

export const LecturerNotificationsPage: React.FC = () => {
  const [notifications, setNotifications] = useState<LecturerNotification[]>(() => lecturerPortalDataService.getNotifications());

  const markRead = (id: string) => {
    lecturerPortalDataService.markNotificationRead(id);
    setNotifications(lecturerPortalDataService.getNotifications());
  };

  return (
    <LecturerLayout title="Faculty Notifications">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Lecturer Console</span><span className="ent-breadcrumb-sep">›</span>
              <span>Notifications</span>
            </div>
            <div className="ent-page-title">Faculty Notifications & Reminders</div>
            <div className="ent-page-subtitle">Alerts for student coursework submissions, attendance deadlines, and grade publishing reminders</div>
          </div>
        </div>

        <div className="ent-table-wrapper">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 20 }}>
            {notifications.map(n => (
              <div
                key={n.id}
                style={{
                  padding: 16, borderRadius: 12, border: '1px solid var(--border)',
                  background: n.isRead ? 'var(--bg-element)' : 'rgba(37,99,235,0.06)',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                    <span className="ent-badge ent-badge-info">{n.category}</span>
                    {!n.isRead && <span className="ent-badge ent-badge-active" style={{ fontSize: '0.65rem' }}>NEW</span>}
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{n.timestamp}</span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-primary)' }}>{n.title}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 4 }}>{n.message}</div>
                </div>
                {!n.isRead && (
                  <button
                    onClick={() => markRead(n.id)}
                    style={{ padding: '4px 10px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 6, fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}
                  >
                    Mark as Read
                  </button>
                )}
              </div>
            ))}
            {notifications.length === 0 && (
              <div className="ent-empty" style={{ padding: '30px 0' }}>
                <div className="ent-empty-icon"><IconAnnouncement size={28} /></div>
                <div className="ent-empty-title">No notifications</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </LecturerLayout>
  );
};
