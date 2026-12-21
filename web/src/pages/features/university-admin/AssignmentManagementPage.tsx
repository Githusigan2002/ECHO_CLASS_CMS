import React, { useState, useMemo } from 'react';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { adminDataService, type AssignmentItem } from '../../../services/adminDataService';

export const AssignmentManagementPage: React.FC = () => {
  const [assignments, setAssignments] = useState<AssignmentItem[]>(() => adminDataService.getAssignments());
  const [search, setSearch]   = useState('');
  const [filterStatus, setFS] = useState('All');
  const [showModal, setShow]  = useState(false);
  const [editing, setEdit]    = useState<AssignmentItem | null>(null);
  const [form, setForm]       = useState<Partial<AssignmentItem>>({});
  const [confirmDelete, setCD] = useState<string | null>(null);

  const filtered = useMemo(() => assignments.filter(a => {
    const ms = a.title.toLowerCase().includes(search.toLowerCase()) || a.subjectCode.includes(search);
    const mf = filterStatus === 'All' || a.status === filterStatus;
    return ms && mf;
  }), [assignments, search, filterStatus]);

  const openAdd  = () => { setEdit(null); setForm({ status: 'Active', submissionType: 'File Upload', totalMarks: 100 }); setShow(true); };
  const openEdit = (a: AssignmentItem) => { setEdit(a); setForm({ ...a }); setShow(true); };

  const save = () => {
    if (!form.title) return;
    let updated: AssignmentItem[];
    if (editing) {
      updated = assignments.map(a => a.id === editing.id ? { ...editing, ...form } as AssignmentItem : a);
    } else {
      updated = [...assignments, { id: `as${Date.now()}`, title: form.title!, subjectCode: form.subjectCode || '', subjectName: form.subjectName || '', batchName: form.batchName || '', description: form.description || '', dueDate: form.dueDate || '', totalMarks: form.totalMarks || 100, totalSubmissions: 0, totalGraded: 0, submissionType: form.submissionType as AssignmentItem['submissionType'] || 'File Upload', status: form.status as AssignmentItem['status'] || 'Active' }];
    }
    setAssignments(updated);
    adminDataService.saveAssignments(updated);
    setShow(false);
  };

  const deleteItem = (id: string) => {
    const u = assignments.filter(a => a.id !== id);
    setAssignments(u);
    adminDataService.saveAssignments(u);
    setCD(null);
  };

  const statusColors: Record<string, string> = { Active: '#6366f1', Grading: '#f59e0b', Closed: '#94a3b8' };
  const inputStyle: React.CSSProperties = { width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' };

  return (
    <AdminLayout title="Assignments">
      <div className="ent-page">
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Operations</span><span className="ent-breadcrumb-sep">›</span><span>Assignments</span>
            </div>
            <div className="ent-page-title">Assignment Management</div>
            <div className="ent-page-subtitle">Create, track, and grade student assignments</div>
          </div>
          <button className="ent-primary-btn" onClick={openAdd}>+ Create Assignment</button>
        </div>

        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {[
            { label: 'Total',       value: assignments.length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Active',      value: assignments.filter(a => a.status === 'Active').length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Grading',     value: assignments.filter(a => a.status === 'Grading').length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Submissions', value: assignments.reduce((a, x) => a + x.totalSubmissions, 0), color: '#334155', bg: '#f1f5f9', icon: '' },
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
                
                <input placeholder="Search assignments..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <select value={filterStatus} onChange={e => setFS(e.target.value)} className="ent-filter-btn" style={{ cursor: 'pointer' }}>
                <option>All</option><option>Active</option><option>Grading</option><option>Closed</option>
              </select>
            </div>
            <div className="ent-toolbar-right">
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{filtered.length} records</span>
            </div>
          </div>
          <table className="ent-table">
            <thead>
              <tr>
                <th>Assignment Title</th>
                <th>Subject</th>
                <th>Batch</th>
                <th>Due Date</th>
                <th>Marks</th>
                <th>Submissions</th>
                <th>Graded</th>
                <th>Progress</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(a => {
                const progress = a.totalSubmissions > 0 ? Math.round((a.totalGraded / a.totalSubmissions) * 100) : 0;
                return (
                  <tr key={a.id}>
                    <td>
                      <div className="ent-cell-name" style={{ fontSize: '0.875rem' }}>{a.title}</div>
                      <div className="ent-cell-sub">{a.submissionType}</div>
                    </td>
                    <td><span className="ent-badge ent-badge-secondary">{a.subjectCode}</span></td>
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{a.batchName}</td>
                    <td style={{ fontWeight: 600, fontSize: '0.83rem', color: new Date(a.dueDate) < new Date() ? '#ef4444' : 'var(--text-primary)' }}>{a.dueDate}</td>
                    <td style={{ fontWeight: 600 }}>{a.totalMarks}</td>
                    <td style={{ fontWeight: 700, color: '#334155' }}>{a.totalSubmissions}</td>
                    <td style={{ fontWeight: 700, color: '#334155' }}>{a.totalGraded}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 60, height: 5, background: 'var(--bg-element)', borderRadius: 3 }}>
                          <div style={{ width: `${progress}%`, height: '100%', background: '#10b981', borderRadius: 3 }} />
                        </div>
                        <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>{progress}%</span>
                      </div>
                    </td>
                    <td>
                      <span className="ent-badge" style={{ background: `${statusColors[a.status]}15`, color: statusColors[a.status] }}>
                        <span className="ent-badge-dot" style={{ background: 'currentColor' }} />{a.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button className="ent-action-btn edit" onClick={() => openEdit(a)}>Edit</button>
                        <button className="ent-action-btn danger" onClick={() => setCD(a.id)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={10}>
                  <div className="ent-empty"><div className="ent-empty-title">No assignments found</div></div>
                </td></tr>
              )}
            </tbody>
          </table>
          <div className="ent-pagination">
            <span>Showing {filtered.length} of {assignments.length} assignments</span>
            <div className="ent-pagination-controls"><button className="ent-page-btn active">1</button></div>
          </div>
        </div>
      </div>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 560, maxWidth: '90vw', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>{editing ? 'Edit Assignment' : 'Create Assignment'}</div>
              <button onClick={() => setShow(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Title</label>
                <input value={form.title || ''} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} style={inputStyle} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Description</label>
                <textarea value={form.description || ''} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} rows={3}
                  style={{ ...inputStyle, resize: 'vertical' }} />
              </div>
              {[
                { key: 'subjectCode', label: 'Subject Code' },
                { key: 'subjectName', label: 'Subject Name' },
                { key: 'batchName',   label: 'Batch' },
                { key: 'dueDate',     label: 'Due Date', type: 'date' },
                { key: 'totalMarks',  label: 'Total Marks', type: 'number' },
              ].map(({ key, label, type }) => (
                <div key={key}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{label}</label>
                  <input type={type || 'text'} value={(form as Record<string, unknown>)[key] as string || ''}
                    onChange={e => setForm(p => ({ ...p, [key]: type === 'number' ? Number(e.target.value) : e.target.value }))}
                    style={inputStyle} />
                </div>
              ))}
              {[
                { key: 'submissionType', label: 'Submission Type', opts: ['File Upload','Online Text','Both'] },
                { key: 'status', label: 'Status', opts: ['Active','Grading','Closed'] },
              ].map(({ key, label, opts }) => (
                <div key={key}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{label}</label>
                  <select value={(form as Record<string, unknown>)[key] as string || ''} onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))} style={inputStyle}>
                    {opts.map(o => <option key={o}>{o}</option>)}
                  </select>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setShow(false)}>Cancel</button>
              <button className="ent-primary-btn" style={{ flex: 2 }} onClick={save}>{editing ? 'Save Changes' : 'Create Assignment'}</button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 24, width: 360, textAlign: 'center', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, marginBottom: 16 }}>Delete Assignment?</div>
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
