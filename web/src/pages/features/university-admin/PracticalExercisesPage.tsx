import React, { useState, useMemo } from 'react';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { adminDataService, type PracticalExercise } from '../../../services/adminDataService';

export const PracticalExercisesPage: React.FC = () => {
  const [practicals, setPracticals] = useState<PracticalExercise[]>(() => adminDataService.getPracticals());
  const [search, setSearch]   = useState('');
  const [filterStatus, setFS] = useState('All');
  const [showModal, setShow]  = useState(false);
  const [editing, setEdit]    = useState<PracticalExercise | null>(null);
  const [form, setForm]       = useState<Partial<PracticalExercise>>({});
  const [confirmDelete, setCD] = useState<string | null>(null);

  const filtered = useMemo(() => practicals.filter(p => {
    const ms = p.title.toLowerCase().includes(search.toLowerCase()) || p.subjectCode.includes(search);
    const mf = filterStatus === 'All' || p.status === filterStatus;
    return ms && mf;
  }), [practicals, search, filterStatus]);

  const openAdd  = () => { setEdit(null); setForm({ status: 'Open', maxScore: 100 }); setShow(true); };
  const openEdit = (p: PracticalExercise) => { setEdit(p); setForm({ ...p }); setShow(true); };

  const save = () => {
    if (!form.title) return;
    let updated: PracticalExercise[];
    if (editing) {
      updated = practicals.map(p => p.id === editing.id ? { ...editing, ...form } as PracticalExercise : p);
    } else {
      updated = [...practicals, { id: `p${Date.now()}`, labCode: form.labCode || `LAB-EX-${Date.now()}`, title: form.title!, subjectCode: form.subjectCode || '', subject: form.subject || '', batchName: form.batchName || '', instructions: form.instructions || '', dueDate: form.dueDate || '', maxScore: form.maxScore || 100, submissionsCount: 0, gradedCount: 0, status: form.status as PracticalExercise['status'] || 'Open' }];
    }
    setPracticals(updated);
    adminDataService.savePracticals(updated);
    setShow(false);
  };

  const deleteItem = (id: string) => {
    const u = practicals.filter(p => p.id !== id);
    setPracticals(u);
    adminDataService.savePracticals(u);
    setCD(null);
  };

  const inputStyle: React.CSSProperties = { width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' };
  const statusColors: Record<string, string> = { Open: '#10b981', Grading: '#f59e0b', Closed: '#94a3b8' };

  return (
    <AdminLayout title="Practicals">
      <div className="ent-page">
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Operations</span><span className="ent-breadcrumb-sep">›</span><span>Practicals</span>
            </div>
            <div className="ent-page-title">Practical Exercises</div>
            <div className="ent-page-subtitle">Manage laboratory practicals and exercise submissions</div>
          </div>
          <button className="ent-primary-btn" onClick={openAdd}>+ Add Practical</button>
        </div>

        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {[
            { label: 'Total Practicals', value: practicals.length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Open',             value: practicals.filter(p => p.status === 'Open').length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Submissions',      value: practicals.reduce((a, p) => a + p.submissionsCount, 0), color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Graded',           value: practicals.reduce((a, p) => a + p.gradedCount, 0), color: '#334155', bg: '#f1f5f9', icon: '' },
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
                
                <input placeholder="Search practicals..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <select value={filterStatus} onChange={e => setFS(e.target.value)} className="ent-filter-btn" style={{ cursor: 'pointer' }}>
                <option>All</option><option>Open</option><option>Grading</option><option>Closed</option>
              </select>
            </div>
            <div className="ent-toolbar-right">
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{filtered.length} records</span>
            </div>
          </div>
          <table className="ent-table">
            <thead>
              <tr>
                <th>Lab Code</th>
                <th>Title</th>
                <th>Subject</th>
                <th>Batch</th>
                <th>Due Date</th>
                <th>Max Score</th>
                <th>Submissions</th>
                <th>Graded</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(p => (
                <tr key={p.id}>
                  <td><span style={{ fontFamily: 'monospace', fontSize: '0.78rem', color: '#334155', fontWeight: 600 }}>{p.labCode}</span></td>
                  <td>
                    <div className="ent-cell-name" style={{ fontSize: '0.875rem' }}>{p.title}</div>
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{p.subject}</td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{p.batchName}</td>
                  <td style={{ fontWeight: 600, fontSize: '0.83rem' }}>{p.dueDate}</td>
                  <td style={{ fontWeight: 600 }}>{p.maxScore}</td>
                  <td style={{ fontWeight: 700, color: '#334155' }}>{p.submissionsCount}</td>
                  <td style={{ fontWeight: 700, color: '#334155' }}>{p.gradedCount}</td>
                  <td>
                    <span className="ent-badge" style={{ background: `${statusColors[p.status]}15`, color: statusColors[p.status] }}>
                      <span className="ent-badge-dot" style={{ background: 'currentColor' }} />{p.status}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="ent-action-btn edit" onClick={() => openEdit(p)}>Edit</button>
                      <button className="ent-action-btn danger" onClick={() => setCD(p.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={10}>
                  <div className="ent-empty"><div className="ent-empty-title">No practicals found</div></div>
                </td></tr>
              )}
            </tbody>
          </table>
          <div className="ent-pagination">
            <span>Showing {filtered.length} of {practicals.length} practicals</span>
            <div className="ent-pagination-controls"><button className="ent-page-btn active">1</button></div>
          </div>
        </div>
      </div>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 540, maxWidth: '90vw', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>{editing ? 'Edit Practical' : 'Add Practical'}</div>
              <button onClick={() => setShow(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              {[
                { key: 'title', label: 'Title', full: true },
                { key: 'labCode', label: 'Lab Code' },
                { key: 'subjectCode', label: 'Subject Code' },
                { key: 'subject', label: 'Subject Name' },
                { key: 'batchName', label: 'Batch' },
                { key: 'dueDate', label: 'Due Date', type: 'date' },
                { key: 'maxScore', label: 'Max Score', type: 'number' },
              ].map(({ key, label, full, type }) => (
                <div key={key} style={{ gridColumn: full ? '1 / -1' : 'auto' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{label}</label>
                  <input type={type || 'text'} value={(form as Record<string, unknown>)[key] as string || ''}
                    onChange={e => setForm(p => ({ ...p, [key]: type === 'number' ? Number(e.target.value) : e.target.value }))}
                    style={inputStyle} />
                </div>
              ))}
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Instructions</label>
                <textarea value={form.instructions || ''} onChange={e => setForm(p => ({ ...p, instructions: e.target.value }))} rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Status</label>
                <select value={form.status || 'Open'} onChange={e => setForm(p => ({ ...p, status: e.target.value as PracticalExercise['status'] }))} style={inputStyle}>
                  <option>Open</option><option>Grading</option><option>Closed</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setShow(false)}>Cancel</button>
              <button className="ent-primary-btn" style={{ flex: 2 }} onClick={save}>{editing ? 'Save' : 'Add Practical'}</button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 24, width: 360, textAlign: 'center', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, marginBottom: 16 }}>Delete Practical?</div>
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
