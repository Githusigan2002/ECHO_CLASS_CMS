import React, { useState, useMemo } from 'react';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { adminDataService, type LearningResource } from '../../../services/adminDataService';

const typeIcons: Record<string, string> = { 'PDF Slide': '', 'Lab Guide': '', 'Video Lecture': '', 'Source Code': '', 'E-Book': '', 'Link': '' };
const typeColors: Record<string, string> = { 'PDF Slide': '#B91C1C', 'Lab Guide': '#15803D', 'Video Lecture': '#1E3A5F', 'Source Code': '#374151', 'E-Book': '#B45309', 'Link': '#1E3A5F' };

export const LearningResourcesPage: React.FC = () => {
  const [resources, setResources] = useState<LearningResource[]>(() => adminDataService.getResources());
  const [search, setSearch]     = useState('');
  const [filterType, setFilter] = useState('All');
  const [showModal, setShow]    = useState(false);
  const [editing, setEdit]      = useState<LearningResource | null>(null);
  const [form, setForm]         = useState<Partial<LearningResource>>({});
  const [confirmDelete, setCD]  = useState<string | null>(null);

  const filtered = useMemo(() => resources.filter(r => {
    const ms = r.title.toLowerCase().includes(search.toLowerCase()) || r.subjectCode.includes(search) || r.uploadedBy.toLowerCase().includes(search.toLowerCase());
    const mf = filterType === 'All' || r.type === filterType;
    return ms && mf;
  }), [resources, search, filterType]);

  const openAdd  = () => { setEdit(null); setForm({ type: 'PDF Slide', isPublic: true, downloadsCount: 0 }); setShow(true); };
  const openEdit = (r: LearningResource) => { setEdit(r); setForm({ ...r }); setShow(true); };

  const save = () => {
    if (!form.title) return;
    let updated: LearningResource[];
    if (editing) {
      updated = resources.map(r => r.id === editing.id ? { ...editing, ...form } as LearningResource : r);
    } else {
      updated = [...resources, { id: `r${Date.now()}`, title: form.title!, type: form.type as LearningResource['type'] || 'PDF Slide', subjectCode: form.subjectCode || '', subjectName: form.subjectName || '', uploadedBy: form.uploadedBy || '', uploadedById: '', fileSize: form.fileSize || '', downloadsCount: 0, uploadDate: new Date().toISOString().split('T')[0], isPublic: form.isPublic ?? true }];
    }
    setResources(updated);
    adminDataService.saveResources(updated);
    setShow(false);
  };

  const deleteItem = (id: string) => {
    const u = resources.filter(r => r.id !== id);
    setResources(u);
    adminDataService.saveResources(u);
    setCD(null);
  };

  const inputStyle: React.CSSProperties = { width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' };

  return (
    <AdminLayout title="Resources">
      <div className="ent-page">
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Operations</span><span className="ent-breadcrumb-sep">›</span><span>Resources</span>
            </div>
            <div className="ent-page-title">Learning Resources</div>
            <div className="ent-page-subtitle">Manage course materials, slides, videos, and lab guides</div>
          </div>
          <button className="ent-primary-btn" onClick={openAdd}>+ Upload Resource</button>
        </div>

        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {[
            { label: 'Total Resources', value: resources.length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'PDF Slides',      value: resources.filter(r => r.type === 'PDF Slide').length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Videos',          value: resources.filter(r => r.type === 'Video Lecture').length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Total Downloads', value: resources.reduce((a, r) => a + r.downloadsCount, 0), color: '#334155', bg: '#f1f5f9', icon: '' },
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

        <div className="ent-table-wrapper">
          <div className="ent-toolbar">
            <div className="ent-toolbar-left">
              <div className="ent-search">
                
                <input placeholder="Search resources..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <select value={filterType} onChange={e => setFilter(e.target.value)} className="ent-filter-btn" style={{ cursor: 'pointer' }}>
                <option>All</option><option>PDF Slide</option><option>Lab Guide</option><option>Video Lecture</option><option>Source Code</option><option>E-Book</option><option>Link</option>
              </select>
            </div>
            <div className="ent-toolbar-right">
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{filtered.length} resources</span>
            </div>
          </div>
          <table className="ent-table">
            <thead>
              <tr>
                <th>Resource</th>
                <th>Type</th>
                <th>Subject</th>
                <th>Uploaded By</th>
                <th>File Size</th>
                <th>Downloads</th>
                <th>Upload Date</th>
                <th>Visibility</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(r => (
                <tr key={r.id}>
                  <td>
                    <div className="ent-cell-profile">
                      <div style={{ width: 36, height: 36, borderRadius: 8, background: `${typeColors[r.type]}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 }}>
                        {typeIcons[r.type]}
                      </div>
                      <div className="ent-cell-name" style={{ fontSize: '0.83rem', maxWidth: 240, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.title}</div>
                    </div>
                  </td>
                  <td>
                    <span className="ent-badge" style={{ background: `${typeColors[r.type]}15`, color: typeColors[r.type] }}>{r.type}</span>
                  </td>
                  <td><span className="ent-badge ent-badge-secondary">{r.subjectCode}</span></td>
                  <td style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>{r.uploadedBy}</td>
                  <td style={{ fontSize: '0.83rem', color: 'var(--text-muted)' }}>{r.fileSize}</td>
                  <td style={{ fontWeight: 700, color: '#334155' }}>{r.downloadsCount}</td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{r.uploadDate}</td>
                  <td>
                    <span className={`ent-badge ${r.isPublic ? 'ent-badge-active' : 'ent-badge-secondary'}`}>
                      {r.isPublic ? 'Public' : 'Private'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="ent-action-btn edit" onClick={() => openEdit(r)}>Edit</button>
                      <button className="ent-action-btn danger" onClick={() => setCD(r.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={9}>
                  <div className="ent-empty"><div className="ent-empty-title">No resources found</div></div>
                </td></tr>
              )}
            </tbody>
          </table>
          <div className="ent-pagination">
            <span>Showing {filtered.length} of {resources.length} resources</span>
            <div className="ent-pagination-controls"><button className="ent-page-btn active">1</button></div>
          </div>
        </div>
      </div>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 520, maxWidth: '90vw', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>{editing ? 'Edit Resource' : 'Upload Resource'}</div>
              <button onClick={() => setShow(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Title</label>
                <input value={form.title || ''} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} style={inputStyle} />
              </div>
              {[
                { key: 'subjectCode', label: 'Subject Code' },
                { key: 'subjectName', label: 'Subject Name' },
                { key: 'uploadedBy',  label: 'Uploaded By' },
                { key: 'fileSize',    label: 'File Size' },
              ].map(({ key, label }) => (
                <div key={key}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{label}</label>
                  <input value={(form as Record<string, unknown>)[key] as string || ''} onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))} style={inputStyle} />
                </div>
              ))}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Type</label>
                <select value={form.type || 'PDF Slide'} onChange={e => setForm(p => ({ ...p, type: e.target.value as LearningResource['type'] }))} style={inputStyle}>
                  <option>PDF Slide</option><option>Lab Guide</option><option>Video Lecture</option><option>Source Code</option><option>E-Book</option><option>Link</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Visibility</label>
                <select value={form.isPublic ? 'Public' : 'Private'} onChange={e => setForm(p => ({ ...p, isPublic: e.target.value === 'Public' }))} style={inputStyle}>
                  <option>Public</option><option>Private</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setShow(false)}>Cancel</button>
              <button className="ent-primary-btn" style={{ flex: 2 }} onClick={save}>{editing ? 'Save Changes' : 'Upload Resource'}</button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 24, width: 360, textAlign: 'center', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, marginBottom: 16 }}>Delete Resource?</div>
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
