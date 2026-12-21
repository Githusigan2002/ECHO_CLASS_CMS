import React, { useState } from 'react';
import { LecturerLayout } from '../../../layouts/LecturerLayout';
import { lecturerPortalDataService, type LecturerAnnouncement } from '../../../services/lecturerPortalDataService';
import { IconAnnouncement, IconPlus} from '../../../components/common/Icons';

export const LecturerAnnouncementsPage: React.FC = () => {
  const [announcements, setAnnouncements] = useState<LecturerAnnouncement[]>(() => lecturerPortalDataService.getAnnouncements());
  const [showModal, setShowModal]         = useState(false);
  const [form, setForm]                   = useState({
    title: '',
    content: '',
    targetClass: 'SE-3A & SE-3B',
    status: 'Published' as LecturerAnnouncement['status'],
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || !form.content) return;

    lecturerPortalDataService.addAnnouncement({
      title: form.title,
      content: form.content,
      targetClass: form.targetClass,
      status: form.status,
    });

    setAnnouncements(lecturerPortalDataService.getAnnouncements());
    setShowModal(false);
    setForm({ title: '', content: '', targetClass: 'SE-3A & SE-3B', status: 'Published' });
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '9px 12px', border: '1px solid var(--border)',
    borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)',
    fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit',
  };

  return (
    <LecturerLayout title="Class Announcements">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Lecturer Console</span><span className="ent-breadcrumb-sep">›</span>
              <span>Announcements</span>
            </div>
            <div className="ent-page-title">Class Announcements Broadcast</div>
            <div className="ent-page-subtitle">Publish important notices, lab updates, or deadline reminders to assigned class cohorts</div>
          </div>
          <button className="ent-primary-btn" onClick={() => setShowModal(true)} style={{ background: '#2563eb' }}>
            <IconPlus size={14} /> Create Class Announcement
          </button>
        </div>

        <div className="ent-table-wrapper">
          <table className="ent-table">
            <thead>
              <tr>
                <th>Title & Details</th>
                <th>Target Class</th>
                <th>Publish Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {announcements.map(a => (
                <tr key={a.id}>
                  <td>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{a.title}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>{a.content}</div>
                  </td>
                  <td><span className="ent-badge ent-badge-info">{a.targetClass}</span></td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{a.publishDate}</td>
                  <td>
                    <span className={`ent-badge ${a.status === 'Published' ? 'ent-badge-active' : 'ent-badge-inactive'}`}>
                      {a.status}
                    </span>
                  </td>
                </tr>
              ))}
              {announcements.length === 0 && (
                <tr>
                  <td colSpan={4}>
                    <div className="ent-empty">
                      <div className="ent-empty-icon"><IconAnnouncement size={28} /></div>
                      <div className="ent-empty-title">No class announcements published</div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 480, maxWidth: '90vw', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem' }}>Create Class Announcement</div>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>
            <form onSubmit={handleCreate}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Announcement Title</label>
                  <input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder="e.g. Room Change Notice" required style={inputStyle} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Target Class Cohort</label>
                  <select value={form.targetClass} onChange={e => setForm(p => ({ ...p, targetClass: e.target.value }))} style={inputStyle}>
                    <option value="SE-3A & SE-3B">SE-3A & SE-3B (Software Architecture)</option>
                    <option value="SE-4A">SE-4A (Full-Stack Engineering)</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Content Body</label>
                  <textarea rows={3} value={form.content} onChange={e => setForm(p => ({ ...p, content: e.target.value }))} placeholder="Announcement details..." required style={{ ...inputStyle, resize: 'vertical' }} />
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                  <button type="button" className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="ent-primary-btn" style={{ flex: 2, background: '#2563eb' }}>Broadcast Announcement</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </LecturerLayout>
  );
};
