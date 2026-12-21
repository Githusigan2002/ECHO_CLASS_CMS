import React, { useState, useMemo } from 'react';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { adminDataService, type AnnouncementItem } from '../../../services/adminDataService';

const categoryColors: Record<string, string> = { 'Campus Wide': '#6366f1', Academic: '#10b981', Exam: '#f59e0b', Emergency: '#ef4444', Event: '#8b5cf6' };

export const AnnouncementsPage: React.FC = () => {
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>(() => adminDataService.getAnnouncements());
  const [search, setSearch]       = useState('');
  const [filterCategory, setFC]   = useState('All');
  const [showModal, setShow]      = useState(false);
  const [editing, setEdit]        = useState<AnnouncementItem | null>(null);
  const [form, setForm]           = useState<Partial<AnnouncementItem>>({});
  const [confirmDelete, setCD]    = useState<string | null>(null);

  const filtered = useMemo(() => announcements.filter(a => {
    const ms = a.title.toLowerCase().includes(search.toLowerCase()) || a.content.toLowerCase().includes(search.toLowerCase());
    const mf = filterCategory === 'All' || a.category === filterCategory;
    return ms && mf;
  }), [announcements, search, filterCategory]);

  const openAdd  = () => { setEdit(null); setForm({ category: 'Campus Wide', targetAudience: 'All', isPinned: false, isPublished: true, publishDate: new Date().toISOString().split('T')[0] }); setShow(true); };
  const openEdit = (a: AnnouncementItem) => { setEdit(a); setForm({ ...a }); setShow(true); };

  const save = () => {
    if (!form.title || !form.content) return;
    let updated: AnnouncementItem[];
    if (editing) {
      updated = announcements.map(a => a.id === editing.id ? { ...editing, ...form } as AnnouncementItem : a);
    } else {
      updated = [...announcements, { id: `an${Date.now()}`, title: form.title!, content: form.content!, category: form.category as AnnouncementItem['category'] || 'Campus Wide', targetAudience: form.targetAudience as AnnouncementItem['targetAudience'] || 'All', publishDate: form.publishDate || new Date().toISOString().split('T')[0], author: form.author || 'Admin', authorRole: 'Admin', isPinned: form.isPinned ?? false, isPublished: form.isPublished ?? true }];
    }
    setAnnouncements(updated);
    adminDataService.saveAnnouncements(updated);
    setShow(false);
  };

  const deleteItem = (id: string) => {
    const u = announcements.filter(a => a.id !== id);
    setAnnouncements(u);
    adminDataService.saveAnnouncements(u);
    setCD(null);
  };

  const inputStyle: React.CSSProperties = { width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' };

  return (
    <AdminLayout title="Announcements">
      <div className="ent-page">
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Communications</span><span className="ent-breadcrumb-sep">›</span><span>Announcements</span>
            </div>
            <div className="ent-page-title">Announcements</div>
            <div className="ent-page-subtitle">Publish and manage university-wide and targeted announcements</div>
          </div>
          <button className="ent-primary-btn" onClick={openAdd}>New Announcement</button>
        </div>

        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {[
            { label: 'Total',        value: announcements.length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Published',    value: announcements.filter(a => a.isPublished).length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Pinned',       value: announcements.filter(a => a.isPinned).length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Emergency',    value: announcements.filter(a => a.category === 'Emergency').length, color: '#334155', bg: '#f1f5f9', icon: '' },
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

        {/* Announcement Cards */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
            <div className="ent-search" style={{ flex: 1, minWidth: 260 }}>
              
              <input placeholder="Search announcements..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            {['All','Campus Wide','Academic','Exam','Emergency','Event'].map(c => (
              <button key={c} onClick={() => setFC(c)}
                className="ent-filter-btn"
                style={{ cursor: 'pointer', background: filterCategory === c ? `${categoryColors[c] || '#6366f1'}15` : 'transparent', color: filterCategory === c ? categoryColors[c] || '#6366f1' : 'var(--text-secondary)', borderColor: filterCategory === c ? categoryColors[c] || '#6366f1' : 'var(--border)' }}>
                {c}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {filtered.map(a => (
              <div key={a.id} style={{
                background: 'var(--bg-card)', border: '1px solid var(--border)',
                borderRadius: 12, padding: '16px 20px',
                borderLeft: `4px solid ${categoryColors[a.category] || '#6366f1'}`,
                boxShadow: 'var(--shadow-sm)',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      {a.isPinned && <span title="Pinned" style={{ fontSize: 11, fontWeight: 700 }}>PINNED</span>}
                      <span className="ent-badge" style={{ background: `${categoryColors[a.category]}15`, color: categoryColors[a.category] }}>{a.category}</span>
                      <span className="ent-badge ent-badge-secondary" style={{ fontSize: '0.68rem' }}>→ {a.targetAudience}</span>
                      {!a.isPublished && <span className="ent-badge ent-badge-inactive">Draft</span>}
                    </div>
                    <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: 6 }}>{a.title}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>{a.content}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 10 }}>
                      By {a.author} · {a.publishDate} {a.expiryDate ? `· Expires: ${a.expiryDate}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                    <button className="ent-action-btn edit" onClick={() => openEdit(a)}>Edit</button>
                    <button className="ent-action-btn danger" onClick={() => setCD(a.id)}>Delete</button>
                  </div>
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="ent-empty" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12 }}>
                
                <div className="ent-empty-title">No announcements found</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 580, maxWidth: '90vw', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>{editing ? 'Edit Announcement' : 'New Announcement'}</div>
              <button onClick={() => setShow(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Title</label>
                <input value={form.title || ''} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} style={inputStyle} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Content</label>
                <textarea value={form.content || ''} onChange={e => setForm(p => ({ ...p, content: e.target.value }))} rows={5} style={{ ...inputStyle, resize: 'vertical' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                {[
                  { key: 'category', label: 'Category', opts: ['Campus Wide','Academic','Exam','Emergency','Event'] },
                  { key: 'targetAudience', label: 'Target Audience', opts: ['All','Students','Lecturers','Staff'] },
                ].map(({ key, label, opts }) => (
                  <div key={key}>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{label}</label>
                    <select value={(form as Record<string, unknown>)[key] as string || ''} onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))} style={inputStyle}>
                      {opts.map(o => <option key={o}>{o}</option>)}
                    </select>
                  </div>
                ))}
                {[
                  { key: 'publishDate', label: 'Publish Date', type: 'date' },
                  { key: 'expiryDate',  label: 'Expiry Date',  type: 'date' },
                  { key: 'author',      label: 'Author' },
                ].map(({ key, label, type }) => (
                  <div key={key}>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{label}</label>
                    <input type={type || 'text'} value={(form as Record<string, unknown>)[key] as string || ''} onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))} style={inputStyle} />
                  </div>
                ))}
                <div style={{ display: 'flex', gap: 12, alignItems: 'center', gridColumn: '1 / -1' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.875rem' }}>
                    <input type="checkbox" checked={form.isPinned ?? false} onChange={e => setForm(p => ({ ...p, isPinned: e.target.checked }))} />
                    Pin announcement
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.875rem' }}>
                    <input type="checkbox" checked={form.isPublished ?? true} onChange={e => setForm(p => ({ ...p, isPublished: e.target.checked }))} />
                    Publish immediately
                  </label>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setShow(false)}>Cancel</button>
              <button className="ent-primary-btn" style={{ flex: 2 }} onClick={save}>{editing ? 'Save Changes' : 'Publish Announcement'}</button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 24, width: 360, textAlign: 'center', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, marginBottom: 16 }}>Delete Announcement?</div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setCD(null)}>Cancel</button>
              <button onClick={() => deleteItem(confirmDelete)} style={{ flex: 1, padding: '8px', background: '#ef4444', color: '#334155', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontFamily: 'inherit' }}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
