import React, { useState, useMemo } from 'react';
import { StudentLayout } from '../../../layouts/StudentLayout';
import { studentPortalDataService, type StudentNotification } from '../../../services/studentPortalDataService';
import { IconAnnouncement, IconSearch } from '../../../components/common/Icons';

export const StudentNotificationsPage: React.FC = () => {
  const [notifications, setNotifications] = useState<StudentNotification[]>(() => studentPortalDataService.getNotifications());
  const [search, setSearch]                 = useState('');
  const [filterCategory, setFilterCategory] = useState('All');

  const filtered = useMemo(() => {
    return notifications.filter(n => {
      const matchSearch =
        n.title.toLowerCase().includes(search.toLowerCase()) ||
        n.message.toLowerCase().includes(search.toLowerCase());
      const matchCat = filterCategory === 'All' || n.category === filterCategory;
      return matchSearch && matchCat;
    });
  }, [notifications, search, filterCategory]);

  const markRead = (id: string) => {
    studentPortalDataService.markNotificationRead(id);
    setNotifications(studentPortalDataService.getNotifications());
  };

  return (
    <StudentLayout title="Academic Notifications">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Student Portal</span><span className="ent-breadcrumb-sep">›</span>
              <span>Notifications</span>
            </div>
            <div className="ent-page-title">Notifications & System Alerts</div>
            <div className="ent-page-subtitle">Stay informed on coursework deadlines, timetable updates, grade releases, and announcements</div>
          </div>
        </div>

        <div className="ent-table-wrapper">
          <div className="ent-toolbar">
            <div className="ent-toolbar-left">
              <div className="ent-search">
                <IconSearch size={15} />
                <input placeholder="Search notifications..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)} className="ent-filter-btn">
                <option value="All">All Categories</option>
                <option value="Assignment">Assignments</option>
                <option value="Grade">Grade Releases</option>
                <option value="Timetable">Timetable Updates</option>
                <option value="Announcement">Announcements</option>
              </select>
            </div>
            <div className="ent-toolbar-right">
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{filtered.length} alerts</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 20 }}>
            {filtered.map(n => (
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
            {filtered.length === 0 && (
              <div className="ent-empty" style={{ padding: '30px 0' }}>
                <div className="ent-empty-icon"><IconAnnouncement size={28} /></div>
                <div className="ent-empty-title">No notifications found</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </StudentLayout>
  );
};
