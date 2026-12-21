import React, { useState, useMemo } from 'react';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { adminDataService, type ClassSession } from '../../../services/adminDataService';

const typeColors: Record<string, string> = { Lecture: '#6366f1', Lab: '#10b981', Tutorial: '#f59e0b' };
const statusColors: Record<string, string> = { Ongoing: '#10b981', Scheduled: '#6366f1', Completed: '#94a3b8', Cancelled: '#ef4444' };

export const ClassManagementPage: React.FC = () => {
  const [classes, setClasses] = useState<ClassSession[]>(() => adminDataService.getClasses());
  const [search, setSearch]     = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterType,   setFilterType]   = useState('All');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing]     = useState<ClassSession | null>(null);
  const [form, setForm]           = useState<Partial<ClassSession>>({});
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const filtered = useMemo(() => classes.filter(c => {
    const ms = c.classCode.toLowerCase().includes(search.toLowerCase()) ||
      c.subjectTitle.toLowerCase().includes(search.toLowerCase()) ||
      c.lecturerName.toLowerCase().includes(search.toLowerCase());
    const mStatus = filterStatus === 'All' || c.status === filterStatus;
    const mType   = filterType   === 'All' || c.type   === filterType;
    return ms && mStatus && mType;
  }), [classes, search, filterStatus, filterType]);

  const openAdd  = () => { setEditing(null); setForm({ status: 'Scheduled', type: 'Lecture', capacity: 60, enrolledCount: 0 }); setShowModal(true); };
  const openEdit = (c: ClassSession) => { setEditing(c); setForm({ ...c }); setShowModal(true); };

  const save = () => {
    if (!form.classCode || !form.subjectTitle) return;
    let updated: ClassSession[];
    if (editing) {
      updated = classes.map(c => c.id === editing.id ? { ...editing, ...form } as ClassSession : c);
    } else {
      updated = [...classes, { id: `cl${Date.now()}`, classCode: form.classCode!, subjectCode: form.subjectCode || '', subjectTitle: form.subjectTitle!, roomNumber: form.roomNumber || '', building: form.building || '', capacity: form.capacity || 60, enrolledCount: form.enrolledCount || 0, lecturerName: form.lecturerName || '', batchName: form.batchName || '', type: form.type as ClassSession['type'] || 'Lecture', status: form.status as ClassSession['status'] || 'Scheduled' }];
    }
    setClasses(updated);
    adminDataService.saveClasses(updated);
    setShowModal(false);
  };

  const deleteItem = (id: string) => {
    const u = classes.filter(c => c.id !== id);
    setClasses(u);
    adminDataService.saveClasses(u);
    setConfirmDelete(null);
  };

  const inputStyle: React.CSSProperties = { width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' };

  return (
    <AdminLayout title="Class Management">
      <div className="ent-page">
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Academic</span><span className="ent-breadcrumb-sep">›</span><span>Classes</span>
            </div>
            <div className="ent-page-title">Class Management</div>
            <div className="ent-page-subtitle">Manage class sessions, room allocation, and enrollment</div>
          </div>
          <button className="ent-primary-btn" onClick={openAdd}>+ Schedule Class</button>
        </div>

        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {[
            { label: 'Total Classes',  value: classes.length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Ongoing',        value: classes.filter(c => c.status === 'Ongoing').length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Scheduled',      value: classes.filter(c => c.status === 'Scheduled').length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Total Enrolled', value: classes.reduce((a, c) => a + c.enrolledCount, 0), color: '#334155', bg: '#f1f5f9', icon: '' },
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
                
                <input placeholder="Search classes..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="ent-filter-btn" style={{ cursor: 'pointer' }}>
                <option>All</option><option>Ongoing</option><option>Scheduled</option><option>Completed</option><option>Cancelled</option>
              </select>
              <select value={filterType} onChange={e => setFilterType(e.target.value)} className="ent-filter-btn" style={{ cursor: 'pointer' }}>
                <option>All</option><option>Lecture</option><option>Lab</option><option>Tutorial</option>
              </select>
            </div>
            <div className="ent-toolbar-right">
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{filtered.length} records</span>
            </div>
          </div>
          <table className="ent-table">
            <thead>
              <tr>
                <th>Class Code</th>
                <th>Subject</th>
                <th>Batch</th>
                <th>Room</th>
                <th>Lecturer</th>
                <th>Enrolled / Cap</th>
                <th>Fill Rate</th>
                <th>Type</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => {
                const fill = Math.round((c.enrolledCount / c.capacity) * 100);
                return (
                  <tr key={c.id}>
                    <td><span style={{ fontFamily: 'monospace', fontSize: '0.8rem', fontWeight: 600, color: '#334155' }}>{c.classCode}</span></td>
                    <td><div className="ent-cell-name" style={{ fontSize: '0.83rem' }}>{c.subjectTitle}</div></td>
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{c.batchName}</td>
                    <td style={{ fontSize: '0.83rem' }}>{c.building} {c.roomNumber}</td>
                    <td style={{ fontSize: '0.83rem' }}>{c.lecturerName}</td>
                    <td><span style={{ fontWeight: 600 }}>{c.enrolledCount}</span><span style={{ color: 'var(--text-muted)' }}> / {c.capacity}</span></td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 50, height: 5, background: 'var(--bg-element)', borderRadius: 3 }}>
                          <div style={{ width: `${fill}%`, height: '100%', background: fill > 90 ? '#ef4444' : fill > 70 ? '#f59e0b' : '#10b981', borderRadius: 3 }} />
                        </div>
                        <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>{fill}%</span>
                      </div>
                    </td>
                    <td>
                      <span className="ent-badge" style={{ background: `${typeColors[c.type]}15`, color: typeColors[c.type] }}>{c.type}</span>
                    </td>
                    <td>
                      <span className="ent-badge" style={{ background: `${statusColors[c.status]}15`, color: statusColors[c.status] }}>
                        <span className="ent-badge-dot" style={{ background: 'currentColor' }} />{c.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button className="ent-action-btn edit" onClick={() => openEdit(c)}>Edit</button>
                        <button className="ent-action-btn danger" onClick={() => setConfirmDelete(c.id)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={10}>
                  <div className="ent-empty"><div className="ent-empty-title">No classes found</div></div>
                </td></tr>
              )}
            </tbody>
          </table>
          <div className="ent-pagination">
            <span>Showing {filtered.length} of {classes.length} classes</span>
            <div className="ent-pagination-controls"><button className="ent-page-btn active">1</button></div>
          </div>
        </div>
      </div>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 560, maxWidth: '90vw', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>{editing ? 'Edit Class' : 'Schedule Class'}</div>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              {[
                { key: 'classCode',    label: 'Class Code',    full: true },
                { key: 'subjectCode',  label: 'Subject Code' },
                { key: 'subjectTitle', label: 'Subject Title' },
                { key: 'lecturerName', label: 'Lecturer' },
                { key: 'batchName',    label: 'Batch' },
                { key: 'building',     label: 'Building' },
                { key: 'roomNumber',   label: 'Room Number' },
                { key: 'capacity',     label: 'Capacity',       type: 'number' },
                { key: 'enrolledCount',label: 'Enrolled',       type: 'number' },
              ].map(({ key, label, full, type }) => (
                <div key={key} style={{ gridColumn: full ? '1 / -1' : 'auto' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{label}</label>
                  <input type={type || 'text'} value={(form as Record<string, unknown>)[key] as string || ''}
                    onChange={e => setForm(p => ({ ...p, [key]: type === 'number' ? Number(e.target.value) : e.target.value }))}
                    style={inputStyle} />
                </div>
              ))}
              {[
                { key: 'type', label: 'Class Type', opts: ['Lecture','Lab','Tutorial'] },
                { key: 'status', label: 'Status', opts: ['Scheduled','Ongoing','Completed','Cancelled'] },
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
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setShowModal(false)}>Cancel</button>
              <button className="ent-primary-btn" style={{ flex: 2 }} onClick={save}>{editing ? 'Save Changes' : 'Schedule Class'}</button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 24, width: 360, textAlign: 'center', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, marginBottom: 16, color: 'var(--text-primary)' }}>Delete this class session?</div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setConfirmDelete(null)}>Cancel</button>
              <button onClick={() => deleteItem(confirmDelete)} style={{ flex: 1, padding: '8px', background: '#ef4444', color: '#334155', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontFamily: 'inherit' }}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
