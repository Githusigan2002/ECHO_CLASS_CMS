import React, { useState, useMemo } from 'react';
import { SuperAdminLayout } from '../../../layouts/SuperAdminLayout';
import { superAdminDataService, type PlatformAnnouncement } from '../../../services/superAdminDataService';
import {
  IconAnnouncement, IconPlus, IconSearch, IconTrash
} from '../../../components/common/Icons';

export const PlatformAnnouncementsPage: React.FC = () => {
  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>(() => superAdminDataService.getAnnouncements());
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<Partial<PlatformAnnouncement>>({
    audience: 'All Universities',
    status: 'Published',
  });

  const filtered = useMemo(() => {
    return announcements.filter(a =>
      a.title.toLowerCase().includes(search.toLowerCase()) ||
      a.content.toLowerCase().includes(search.toLowerCase())
    );
  }, [announcements, search]);

  const save = () => {
    if (!form.title || !form.content) return;
    const newRecord: PlatformAnnouncement = {
      id: `ann-${Date.now()}`,
      title: form.title!,
      content: form.content!,
      audience: (form.audience as PlatformAnnouncement['audience']) || 'All Universities',
      status: (form.status as PlatformAnnouncement['status']) || 'Published',
      publishDate: new Date().toISOString().split('T')[0],
      createdByName: 'SuperAdmin Team',
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
    };
    const updated = [newRecord, ...announcements];
    setAnnouncements(updated);
    superAdminDataService.saveAnnouncements(updated);
    setShowModal(false);
  };

  const deleteAnnouncement = (id: string) => {
    if (window.confirm('Are you sure you want to delete this platform announcement?')) {
      const updated = announcements.filter(a => a.id !== id);
      setAnnouncements(updated);
      superAdminDataService.saveAnnouncements(updated);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '9px 12px', border: '1px solid var(--border)',
    borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)',
    fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit',
  };

  return (
    <SuperAdminLayout title="Platform Announcements">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Platform Governance</span><span className="ent-breadcrumb-sep">›</span>
              <span>Announcements</span>
            </div>
            <div className="ent-page-title">Platform Announcements</div>
            <div className="ent-page-subtitle">Publish system-wide notifications and maintenance broadcasts to university tenants</div>
          </div>
          <button className="ent-primary-btn" onClick={() => setShowModal(true)} style={{ background: '#2563eb' }}>
            <IconPlus size={14} /> Create Announcement
          </button>
        </div>

        <div className="ent-table-wrapper">
          <div className="ent-toolbar">
            <div className="ent-toolbar-left">
              <div className="ent-search">
                <IconSearch size={15} />
                <input placeholder="Search announcements..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
            </div>
          </div>

          <table className="ent-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Audience Target</th>
                <th>Status</th>
                <th>Publish Date</th>
                <th>Created By</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(a => (
                <tr key={a.id}>
                  <td>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{a.title}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>{a.content}</div>
                  </td>
                  <td><span className="ent-badge ent-badge-info">{a.audience}</span></td>
                  <td>
                    <span className={`ent-badge ${a.status === 'Published' ? 'ent-badge-active' : 'ent-badge-inactive'}`}>
                      {a.status}
                    </span>
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{a.publishDate}</td>
                  <td style={{ fontSize: '0.83rem' }}>{a.createdByName}</td>
                  <td>
                    <button className="ent-action-btn danger" onClick={() => deleteAnnouncement(a.id)} title="Delete Announcement">
                      <IconTrash size={14} />
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className="ent-empty">
                      <div className="ent-empty-icon"><IconAnnouncement size={28} /></div>
                      <div className="ent-empty-title">No platform announcements</div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 500, maxWidth: '90vw', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
                Create Platform Announcement
              </div>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Announcement Title</label>
                <input value={form.title || ''} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder="e.g. Scheduled System Upgrade Notice" required style={inputStyle} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Target Audience</label>
                <select value={form.audience || 'All Universities'} onChange={e => setForm(p => ({ ...p, audience: e.target.value as PlatformAnnouncement['audience'] }))} style={inputStyle}>
                  <option value="All Universities">All Universities (Platform Wide)</option>
                  <option value="Selected Universities">Selected Enterprise Tenants</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Publishing Status</label>
                <select value={form.status || 'Published'} onChange={e => setForm(p => ({ ...p, status: e.target.value as PlatformAnnouncement['status'] }))} style={inputStyle}>
                  <option value="Published">Publish Immediately</option>
                  <option value="Scheduled">Schedule for Later</option>
                  <option value="Draft">Save as Draft</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Content Details</label>
                <textarea rows={4} value={form.content || ''} onChange={e => setForm(p => ({ ...p, content: e.target.value }))} placeholder="Enter announcement body text..." required style={{ ...inputStyle, resize: 'vertical' }} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setShowModal(false)}>Cancel</button>
              <button className="ent-primary-btn" style={{ flex: 2, background: '#2563eb' }} onClick={save}>Publish Announcement</button>
            </div>
          </div>
        </div>
      )}
    </SuperAdminLayout>
  );
};
