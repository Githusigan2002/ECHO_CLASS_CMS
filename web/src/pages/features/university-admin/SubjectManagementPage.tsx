import React, { useState, useMemo } from 'react';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { adminDataService, type SubjectModule } from '../../../services/adminDataService';

const avatarColors = ['#374151','#374151','#374151','#374151','#374151'];
const avatarColor  = (i: number) => avatarColors[i % avatarColors.length];

export const SubjectManagementPage: React.FC = () => {
  const [subjects, setSubjects] = useState<SubjectModule[]>(() => adminDataService.getSubjects());
  const courses = adminDataService.getCourses();
  const [search, setSearch]       = useState('');
  const [filterType, setFilter]   = useState('All');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing]     = useState<SubjectModule | null>(null);
  const [form, setForm]           = useState<Partial<SubjectModule>>({});
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const filtered = useMemo(() => subjects.filter(s => {
    const ms = s.title.toLowerCase().includes(search.toLowerCase()) || s.code.toLowerCase().includes(search.toLowerCase()) || s.assignedLecturer.toLowerCase().includes(search.toLowerCase());
    const mf = filterType === 'All' || s.type === filterType;
    return ms && mf;
  }), [subjects, search, filterType]);

  const openAdd  = () => { setEditing(null); setForm({ status: 'Active', type: 'Compulsory', credits: 4, yearLevel: 1, semester: 'Semester 1', courseId: courses[0]?.id, department: courses[0]?.department }); setShowModal(true); };
  const openEdit = (s: SubjectModule) => { setEditing(s); setForm({ ...s }); setShowModal(true); };

  const handleSave = (createdAt: number) => {
    if (!form.title || !form.code) return;
    let updated: SubjectModule[];
    if (editing) {
      updated = subjects.map(s => s.id === editing.id ? { ...editing, ...form } as SubjectModule : s);
    } else {
      const c = courses.find(x => x.id === form.courseId);
      updated = [...subjects, { id: `s${createdAt}`, code: form.code!, title: form.title!, credits: form.credits || 4, courseId: form.courseId || '', department: c?.department || '', semester: form.semester || 'Semester 1', yearLevel: form.yearLevel || 1, assignedLecturerId: form.assignedLecturerId || '', assignedLecturer: form.assignedLecturer || '', type: form.type as SubjectModule['type'] || 'Compulsory', status: form.status as SubjectModule['status'] || 'Active' }];
    }
    setSubjects(updated);
    adminDataService.saveSubjects(updated);
    setShowModal(false);
  };

  const deleteItem = (id: string) => {
    const u = subjects.filter(s => s.id !== id);
    setSubjects(u);
    adminDataService.saveSubjects(u);
    setConfirmDelete(null);
  };

  const inputStyle: React.CSSProperties = { width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' };

  return (
    <AdminLayout title="Subject Management">
      <div className="ent-page">
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Academic</span><span className="ent-breadcrumb-sep">›</span><span>Subjects</span>
            </div>
            <div className="ent-page-title">Subject Management</div>
            <div className="ent-page-subtitle">Manage modules, credits, and lecturer assignments</div>
          </div>
          <button className="ent-primary-btn" onClick={openAdd}>+ Add Subject</button>
        </div>

        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {[
            { label: 'Total Subjects',    value: subjects.length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Compulsory',        value: subjects.filter(s => s.type === 'Compulsory').length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Elective',          value: subjects.filter(s => s.type === 'Elective').length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Total Credits',     value: subjects.reduce((a, s) => a + s.credits, 0), color: '#334155', bg: '#f1f5f9', icon: '' },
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
                
                <input placeholder="Search subjects..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <select value={filterType} onChange={e => setFilter(e.target.value)} className="ent-filter-btn" style={{ cursor: 'pointer' }}>
                <option>All</option><option>Compulsory</option><option>Elective</option>
              </select>
            </div>
            <div className="ent-toolbar-right">
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{filtered.length} records</span>
            </div>
          </div>
          <table className="ent-table">
            <thead>
              <tr>
                <th>Subject</th>
                <th>Code</th>
                <th>Department</th>
                <th>Semester</th>
                <th>Year</th>
                <th>Credits</th>
                <th>Type</th>
                <th>Assigned Lecturer</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s, i) => (
                <tr key={s.id}>
                  <td>
                    <div className="ent-cell-profile">
                      <div className="ent-avatar" style={{ background: avatarColor(i), borderRadius: 8, fontSize: '0.65rem' }}>{s.code.slice(0,3)}</div>
                      <div className="ent-cell-name">{s.title}</div>
                    </div>
                  </td>
                  <td><span className="ent-badge ent-badge-secondary">{s.code}</span></td>
                  <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{s.department}</td>
                  <td style={{ fontSize: '0.83rem' }}>{s.semester}</td>
                  <td style={{ fontWeight: 600 }}>Year {s.yearLevel}</td>
                  <td style={{ fontWeight: 600, color: '#334155' }}>{s.credits}</td>
                  <td>
                    <span className={`ent-badge ${s.type === 'Compulsory' ? 'ent-badge-info' : 'ent-badge-secondary'}`}>
                      {s.type}
                    </span>
                  </td>
                  <td>
                    <div className="ent-cell-profile">
                      <div className="ent-avatar" style={{ width: 26, height: 26, fontSize: '0.6rem', background: '#374151' }}>
                        {s.assignedLecturer.split(' ').map(n => n[0]).join('').slice(0,2).toUpperCase()}
                      </div>
                      <span style={{ fontSize: '0.83rem' }}>{s.assignedLecturer}</span>
                    </div>
                  </td>
                  <td>
                    <span className={`ent-badge ${s.status === 'Active' ? 'ent-badge-active' : 'ent-badge-secondary'}`}>
                      <span className="ent-badge-dot" style={{ background: 'currentColor' }} />{s.status}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="ent-action-btn edit" onClick={() => openEdit(s)}>Edit</button>
                      <button className="ent-action-btn danger" onClick={() => setConfirmDelete(s.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={10}>
                  <div className="ent-empty"><div className="ent-empty-title">No subjects found</div></div>
                </td></tr>
              )}
            </tbody>
          </table>
          <div className="ent-pagination">
            <span>Showing {filtered.length} of {subjects.length} subjects</span>
            <div className="ent-pagination-controls"><button className="ent-page-btn active">1</button></div>
          </div>
        </div>
      </div>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 560, maxWidth: '90vw', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>{editing ? 'Edit Subject' : 'Add Subject'}</div>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              {[
                { key: 'title', label: 'Subject Title', full: true },
                { key: 'code', label: 'Subject Code' },
                { key: 'assignedLecturer', label: 'Assigned Lecturer' },
                { key: 'credits', label: 'Credits', type: 'number' },
                { key: 'yearLevel', label: 'Year Level', type: 'number' },
              ].map(({ key, label, full, type }) => (
                <div key={key} style={{ gridColumn: full ? '1 / -1' : 'auto' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{label}</label>
                  <input type={type || 'text'} value={(form as Record<string, unknown>)[key] as string || ''}
                    onChange={e => setForm(p => ({ ...p, [key]: type === 'number' ? Number(e.target.value) : e.target.value }))}
                    style={inputStyle} />
                </div>
              ))}
              {[
                { key: 'semester', label: 'Semester', opts: ['Semester 1','Semester 2','Semester 3','Semester 4','Semester 5','Semester 6','Semester 7','Semester 8'] },
                { key: 'type',    label: 'Type',     opts: ['Compulsory','Elective'] },
                { key: 'status',  label: 'Status',   opts: ['Active','Archived'] },
              ].map(({ key, label, opts }) => (
                <div key={key}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{label}</label>
                  <select value={(form as Record<string, unknown>)[key] as string || ''} onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))} style={inputStyle}>
                    {opts.map(o => <option key={o}>{o}</option>)}
                  </select>
                </div>
              ))}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Course</label>
                <select value={form.courseId || ''} onChange={e => { const c = courses.find(x => x.id === e.target.value); setForm(p => ({ ...p, courseId: e.target.value, department: c?.department })); }} style={inputStyle}>
                  {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setShowModal(false)}>Cancel</button>
              <button className="ent-primary-btn" style={{ flex: 2 }} onClick={() => handleSave(Date.now())}>{editing ? 'Save Changes' : 'Add Subject'}</button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 24, width: 360, textAlign: 'center', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, marginBottom: 8 }}>Delete Subject?</div>
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setConfirmDelete(null)}>Cancel</button>
              <button onClick={() => deleteItem(confirmDelete)} style={{ flex: 1, padding: '8px', background: '#ef4444', color: '#334155', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontFamily: 'inherit' }}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
