import React, { useState, useMemo } from 'react';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { adminDataService, type CourseProgram } from '../../../services/adminDataService';

const avatarColors = ['#374151','#374151','#374151','#374151','#374151','#374151'];
const avatarColor  = (i: number) => avatarColors[i % avatarColors.length];

export const CourseManagementPage: React.FC = () => {
  const [courses, setCourses]   = useState<CourseProgram[]>(() => adminDataService.getCourses());
  const departments = adminDataService.getDepartments();
  const [search, setSearch]     = useState('');
  const [filterType, setFilter] = useState('All');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing]   = useState<CourseProgram | null>(null);
  const [form, setForm]         = useState<Partial<CourseProgram>>({});
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const filtered = useMemo(() => courses.filter(c => {
    const ms = c.title.toLowerCase().includes(search.toLowerCase()) || c.code.toLowerCase().includes(search.toLowerCase());
    const mf = filterType === 'All' || c.degreeType === filterType;
    return ms && mf;
  }), [courses, search, filterType]);

  const openAdd  = () => { setEditing(null); setForm({ status: 'Active', degreeType: 'Bachelor', durationYears: 4, totalModules: 24, totalCredits: 120, intakeCapacity: 50, departmentId: departments[0]?.id, department: departments[0]?.name }); setShowModal(true); };
  const openEdit = (c: CourseProgram) => { setEditing(c); setForm({ ...c }); setShowModal(true); };

  const handleSave = (createdAt: number) => {
    if (!form.title || !form.code) return;
    const dept = departments.find(d => d.id === form.departmentId);
    let updated: CourseProgram[];
    if (editing) {
      updated = courses.map(c => c.id === editing.id ? { ...editing, ...form } as CourseProgram : c);
    } else {
      updated = [...courses, { id: `c${createdAt}`, title: form.title!, code: form.code!, departmentId: form.departmentId || '', department: dept?.name || '', degreeType: form.degreeType as CourseProgram['degreeType'] || 'Bachelor', durationYears: form.durationYears || 4, totalCredits: form.totalCredits || 120, totalModules: form.totalModules || 24, coordinator: form.coordinator || '', intakeCapacity: form.intakeCapacity || 50, status: form.status as CourseProgram['status'] || 'Active' }];
    }
    setCourses(updated);
    adminDataService.saveCourses(updated);
    setShowModal(false);
  };

  const deleteItem = (id: string) => {
    const updated = courses.filter(c => c.id !== id);
    setCourses(updated);
    adminDataService.saveCourses(updated);
    setConfirmDelete(null);
  };

  const degreeColors: Record<string, string> = { Bachelor: '#1E3A5F', Master: '#374151', Diploma: '#6B7280', Certificate: '#15803D' };

  return (
    <AdminLayout title="Course Management">
      <div className="ent-page">
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Academic</span><span className="ent-breadcrumb-sep">›</span><span>Courses</span>
            </div>
            <div className="ent-page-title">Course Management</div>
            <div className="ent-page-subtitle">Manage degree programs, diplomas, and course structures</div>
          </div>
          <button className="ent-primary-btn" onClick={openAdd}>+ Add Course</button>
        </div>

        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {[
            { label: 'Total Courses',  value: courses.length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Bachelors',      value: courses.filter(c => c.degreeType === 'Bachelor').length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Masters',        value: courses.filter(c => c.degreeType === 'Master').length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Diplomas',       value: courses.filter(c => c.degreeType === 'Diploma').length, color: '#334155', bg: '#f1f5f9', icon: '' },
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
                
                <input placeholder="Search courses..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <select value={filterType} onChange={e => setFilter(e.target.value)} className="ent-filter-btn" style={{ cursor: 'pointer' }}>
                <option>All</option><option>Bachelor</option><option>Master</option><option>Diploma</option><option>Certificate</option>
              </select>
            </div>
            <div className="ent-toolbar-right">
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{filtered.length} records</span>
            </div>
          </div>
          <table className="ent-table">
            <thead>
              <tr>
                <th>Course</th>
                <th>Code</th>
                <th>Department</th>
                <th>Type</th>
                <th>Duration</th>
                <th>Credits</th>
                <th>Modules</th>
                <th>Coordinator</th>
                <th>Intake</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c, i) => (
                <tr key={c.id}>
                  <td>
                    <div className="ent-cell-profile">
                      <div className="ent-avatar" style={{ background: avatarColor(i), borderRadius: 8, fontSize: '0.65rem', width: 36, height: 36 }}>{c.code.slice(0,3)}</div>
                      <div className="ent-cell-name">{c.title}</div>
                    </div>
                  </td>
                  <td><span className="ent-badge ent-badge-secondary">{c.code}</span></td>
                  <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{c.department}</td>
                  <td>
                    <span className="ent-badge" style={{ background: `${degreeColors[c.degreeType]}15`, color: degreeColors[c.degreeType] }}>
                      {c.degreeType}
                    </span>
                  </td>
                  <td style={{ fontWeight: 600 }}>{c.durationYears} yrs</td>
                  <td style={{ fontWeight: 600 }}>{c.totalCredits}</td>
                  <td style={{ fontWeight: 600 }}>{c.totalModules}</td>
                  <td style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>{c.coordinator}</td>
                  <td style={{ fontWeight: 600 }}>{c.intakeCapacity}</td>
                  <td>
                    <span className={`ent-badge ${c.status === 'Active' ? 'ent-badge-active' : c.status === 'Under Review' ? 'ent-badge-inactive' : 'ent-badge-secondary'}`}>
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
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={11}>
                  <div className="ent-empty"><div className="ent-empty-title">No courses found</div></div>
                </td></tr>
              )}
            </tbody>
          </table>
          <div className="ent-pagination">
            <span>Showing {filtered.length} of {courses.length} courses</span>
            <div className="ent-pagination-controls"><button className="ent-page-btn active">1</button></div>
          </div>
        </div>
      </div>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 580, maxWidth: '90vw', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>{editing ? 'Edit Course' : 'Add New Course'}</div>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Course Title</label>
                <input value={form.title || ''} onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                  style={{ width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' }} />
              </div>
              {[
                { key: 'code', label: 'Course Code' },
                { key: 'coordinator', label: 'Coordinator' },
                { key: 'durationYears', label: 'Duration (Years)', type: 'number' },
                { key: 'totalCredits',  label: 'Total Credits',    type: 'number' },
                { key: 'totalModules',  label: 'Total Modules',    type: 'number' },
                { key: 'intakeCapacity', label: 'Intake Capacity', type: 'number' },
              ].map(({ key, label, type }) => (
                <div key={key}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{label}</label>
                  <input type={type || 'text'} value={(form as Record<string, unknown>)[key] as string || ''}
                    onChange={e => setForm(p => ({ ...p, [key]: type === 'number' ? Number(e.target.value) : e.target.value }))}
                    style={{ width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' }} />
                </div>
              ))}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Department</label>
                <select value={form.departmentId || ''} onChange={e => { const d = departments.find(x => x.id === e.target.value); setForm(p => ({ ...p, departmentId: e.target.value, department: d?.name || '' })); }}
                  style={{ width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' }}>
                  {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Degree Type</label>
                <select value={form.degreeType || 'Bachelor'} onChange={e => setForm(p => ({ ...p, degreeType: e.target.value as CourseProgram['degreeType'] }))}
                  style={{ width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' }}>
                  <option>Bachelor</option><option>Master</option><option>Diploma</option><option>Certificate</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Status</label>
                <select value={form.status || 'Active'} onChange={e => setForm(p => ({ ...p, status: e.target.value as CourseProgram['status'] }))}
                  style={{ width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' }}>
                  <option>Active</option><option>Under Review</option><option>Inactive</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setShowModal(false)}>Cancel</button>
              <button className="ent-primary-btn" style={{ flex: 2 }} onClick={() => handleSave(Date.now())}>{editing ? 'Save Changes' : 'Add Course'}</button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 24, width: 360, textAlign: 'center', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, marginBottom: 8, color: 'var(--text-primary)' }}>Delete Course?</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 20 }}>All batches and subjects under this course will be affected.</div>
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
