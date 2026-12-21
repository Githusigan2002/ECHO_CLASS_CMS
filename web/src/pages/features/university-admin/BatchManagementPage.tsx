import React, { useState, useMemo } from 'react';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { adminDataService, type Batch } from '../../../services/adminDataService';

const avatarColors = ['#6366f1','#8b5cf6','#06b6d4','#10b981','#f59e0b'];
const avatarColor  = (i: number) => avatarColors[i % avatarColors.length];

export const BatchManagementPage: React.FC = () => {
  const [batches, setBatches] = useState<Batch[]>(() => adminDataService.getBatches());
  const courses = adminDataService.getCourses();
  const [search, setSearch]       = useState('');
  const [filterStatus, setFilter] = useState('All');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing]     = useState<Batch | null>(null);
  const [form, setForm]           = useState<Partial<Batch>>({});
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const filtered = useMemo(() => batches.filter(b => {
    const ms = b.name.toLowerCase().includes(search.toLowerCase()) ||
      b.courseName.toLowerCase().includes(search.toLowerCase());
    const mf = filterStatus === 'All' || b.status === filterStatus;
    return ms && mf;
  }), [batches, search, filterStatus]);

  const openAdd  = () => { setEditing(null); setForm({ status: 'Active', courseId: courses[0]?.id, courseName: courses[0]?.title, courseCode: courses[0]?.code, intake: 50, currentEnrolled: 0 }); setShowModal(true); };
  const openEdit = (b: Batch) => { setEditing(b); setForm({ ...b }); setShowModal(true); };

  const handleSave = (createdAt: number) => {
    if (!form.name || !form.courseId) return;
    const selectedCourse = courses.find(c => c.id === form.courseId);
    let updated: Batch[];
    if (editing) {
      updated = batches.map(b => b.id === editing.id ? { ...editing, ...form } as Batch : b);
    } else {
      const nb: Batch = {
        id: `b${createdAt}`,
        name: form.name!, courseId: form.courseId!,
        courseName: selectedCourse?.title || form.courseName || '',
        courseCode: selectedCourse?.code || form.courseCode || '',
        academicYear: form.academicYear || '2025/2026',
        startDate: form.startDate || '', endDate: form.endDate || '',
        intake: form.intake || 50, currentEnrolled: form.currentEnrolled || 0,
        status: form.status as Batch['status'] || 'Active',
      };
      updated = [...batches, nb];
    }
    setBatches(updated);
    adminDataService.saveBatches(updated);
    setShowModal(false);
  };

  const deleteItem = (id: string) => {
    const updated = batches.filter(b => b.id !== id);
    setBatches(updated);
    adminDataService.saveBatches(updated);
    setConfirmDelete(null);
  };

  const statusBadge = (status: Batch['status']) => {
    if (status === 'Active')    return <span className="ent-badge ent-badge-active"><span className="ent-badge-dot" style={{ background: 'currentColor' }} />Active</span>;
    if (status === 'Completed') return <span className="ent-badge ent-badge-secondary">Completed</span>;
    return <span className="ent-badge ent-badge-info"><span className="ent-badge-dot" style={{ background: 'currentColor' }} />Upcoming</span>;
  };

  return (
    <AdminLayout title="Batch Management">
      <div className="ent-page">
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Academic</span><span className="ent-breadcrumb-sep">›</span>
              <span>Batches</span>
            </div>
            <div className="ent-page-title">Batch Management</div>
            <div className="ent-page-subtitle">Manage student cohorts and academic year intakes</div>
          </div>
          <button className="ent-primary-btn" onClick={openAdd}>+ Add Batch</button>
        </div>

        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {[
            { label: 'Total Batches',  value: batches.length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Active Batches', value: batches.filter(b => b.status === 'Active').length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Total Enrolled', value: batches.reduce((a, b) => a + b.currentEnrolled, 0), color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Total Intake',   value: batches.reduce((a, b) => a + b.intake, 0), color: '#334155', bg: '#f1f5f9', icon: '' },
          ].map(s => (
            <div key={s.label} className="ent-stat-card">
              <div className="ent-stat-accent" style={{ background: s.color }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div className="ent-stat-label">{s.label}</div>
                  <div className="ent-stat-value" style={{ marginTop: 6 }}>{s.value}</div>
                </div>
                <div className="ent-stat-icon" style={{ background: s.bg, fontSize: 18 }}>{s.icon}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="ent-table-wrapper">
          <div className="ent-toolbar">
            <div className="ent-toolbar-left">
              <div className="ent-search">
                
                <input placeholder="Search batches..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <select value={filterStatus} onChange={e => setFilter(e.target.value)} className="ent-filter-btn" style={{ cursor: 'pointer' }}>
                <option>All</option><option>Active</option><option>Completed</option><option>Upcoming</option>
              </select>
            </div>
            <div className="ent-toolbar-right">
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{filtered.length} records</span>
            </div>
          </div>
          <table className="ent-table">
            <thead>
              <tr>
                <th>Batch</th>
                <th>Course</th>
                <th>Academic Year</th>
                <th>Start Date</th>
                <th>End Date</th>
                <th>Intake</th>
                <th>Enrolled</th>
                <th>Fill Rate</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b, i) => {
                const fillRate = Math.round((b.currentEnrolled / b.intake) * 100);
                return (
                  <tr key={b.id}>
                    <td>
                      <div className="ent-cell-profile">
                        <div className="ent-avatar" style={{ background: avatarColor(i), borderRadius: 8, fontSize: '0.65rem' }}>
                          {b.courseCode}
                        </div>
                        <div className="ent-cell-name">{b.name}</div>
                      </div>
                    </td>
                    <td>
                      <div className="ent-cell-name" style={{ fontSize: '0.83rem' }}>{b.courseName}</div>
                      <div className="ent-cell-sub">{b.courseCode}</div>
                    </td>
                    <td><span className="ent-badge ent-badge-secondary">{b.academicYear}</span></td>
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.83rem' }}>{b.startDate}</td>
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.83rem' }}>{b.endDate}</td>
                    <td style={{ fontWeight: 600 }}>{b.intake}</td>
                    <td style={{ fontWeight: 600, color: '#334155' }}>{b.currentEnrolled}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 60, height: 5, background: 'var(--bg-element)', borderRadius: 3 }}>
                          <div style={{ width: `${fillRate}%`, height: '100%', background: fillRate > 90 ? '#10b981' : fillRate > 60 ? '#f59e0b' : '#ef4444', borderRadius: 3 }} />
                        </div>
                        <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>{fillRate}%</span>
                      </div>
                    </td>
                    <td>{statusBadge(b.status)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button className="ent-action-btn edit" onClick={() => openEdit(b)}>Edit</button>
                        <button className="ent-action-btn danger" onClick={() => setConfirmDelete(b.id)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={10}>
                  <div className="ent-empty">
                    
                    <div className="ent-empty-title">No batches found</div>
                  </div>
                </td></tr>
              )}
            </tbody>
          </table>
          <div className="ent-pagination">
            <span>Showing {filtered.length} of {batches.length} batches</span>
            <div className="ent-pagination-controls"><button className="ent-page-btn active">1</button></div>
          </div>
        </div>
      </div>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 540, maxWidth: '90vw', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>{editing ? 'Edit Batch' : 'Add New Batch'}</div>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Course</label>
                <select value={form.courseId || ''} onChange={e => {
                  const c = courses.find(x => x.id === e.target.value);
                  setForm(p => ({ ...p, courseId: e.target.value, courseName: c?.title, courseCode: c?.code }));
                }} style={{ width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' }}>
                  {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </div>
              {[
                { key: 'name', label: 'Batch Name (e.g. SE-2025-A)' },
                { key: 'academicYear', label: 'Academic Year' },
                { key: 'startDate', label: 'Start Date', type: 'date' },
                { key: 'endDate',   label: 'End Date',   type: 'date' },
                { key: 'intake',    label: 'Intake Size', type: 'number' },
                { key: 'currentEnrolled', label: 'Currently Enrolled', type: 'number' },
              ].map(({ key, label, type }) => (
                <div key={key}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{label}</label>
                  <input type={type || 'text'} value={(form as Record<string, unknown>)[key] as string || ''}
                    onChange={e => setForm(p => ({ ...p, [key]: type === 'number' ? Number(e.target.value) : e.target.value }))}
                    style={{ width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' }} />
                </div>
              ))}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Status</label>
                <select value={form.status || 'Active'} onChange={e => setForm(p => ({ ...p, status: e.target.value as Batch['status'] }))}
                  style={{ width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' }}>
                  <option>Active</option><option>Upcoming</option><option>Completed</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setShowModal(false)}>Cancel</button>
              <button className="ent-primary-btn" style={{ flex: 2 }} onClick={() => handleSave(Date.now())}>{editing ? 'Save Changes' : 'Add Batch'}</button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 24, width: 360, textAlign: 'center', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, marginBottom: 8, color: 'var(--text-primary)' }}>Delete Batch?</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 20 }}>All enrolled student records in this batch may be affected.</div>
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
