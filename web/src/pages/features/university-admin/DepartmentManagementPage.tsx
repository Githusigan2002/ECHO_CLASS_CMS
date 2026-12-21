import React, { useState, useMemo } from 'react';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { adminDataService, type Department } from '../../../services/adminDataService';
import { IconDepartment, IconStudent, IconLecturer, IconCourse, IconPlus } from '../../../components/common/Icons';

const avatarColors = ['#374151','#374151','#374151','#374151','#374151'];
const avatarColor  = (i: number) => avatarColors[i % avatarColors.length];

export const DepartmentManagementPage: React.FC = () => {
  const [departments, setDepartments] = useState<Department[]>(() => adminDataService.getDepartments());
  const faculties = adminDataService.getFaculties();
  const [search, setSearch]         = useState('');
  const [filterFaculty, setFilter]  = useState('All');
  const [showModal, setShowModal]   = useState(false);
  const [editing, setEditing]       = useState<Department | null>(null);
  const [form, setForm]             = useState<Partial<Department>>({});
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return departments.filter(d => {
      const matchSearch = d.name.toLowerCase().includes(search.toLowerCase()) ||
        d.code.toLowerCase().includes(search.toLowerCase()) ||
        d.hod.toLowerCase().includes(search.toLowerCase());
      const matchFaculty = filterFaculty === 'All' || d.facultyName.includes(filterFaculty);
      return matchSearch && matchFaculty;
    });
  }, [departments, search, filterFaculty]);

  const openAdd  = () => { setEditing(null); setForm({ status: 'Active', facultyId: faculties[0]?.id, facultyName: faculties[0]?.name }); setShowModal(true); };
  const openEdit = (d: Department) => { setEditing(d); setForm({ ...d }); setShowModal(true); };

  const handleSave = (createdAt: number) => {
    if (!form.name || !form.code || !form.hod) return;
    let updated: Department[];
    if (editing) {
      updated = departments.map(d => d.id === editing.id ? { ...editing, ...form } as Department : d);
    } else {
      const selectedFaculty = faculties.find(f => f.id === form.facultyId);
      const nd: Department = {
        id: `d${createdAt}`, name: form.name!, code: form.code!, hod: form.hod!,
        hodEmail: form.hodEmail || '', facultyId: form.facultyId || '',
        facultyName: selectedFaculty?.name || '',
        courseCount: 0, lecturerCount: 0, studentCount: 0,
        status: form.status as Department['status'] || 'Active',
      };
      updated = [...departments, nd];
    }
    setDepartments(updated);
    adminDataService.saveDepartments(updated);
    setShowModal(false);
  };

  const deleteItem = (id: string) => {
    const updated = departments.filter(d => d.id !== id);
    setDepartments(updated);
    adminDataService.saveDepartments(updated);
    setConfirmDelete(null);
  };

  return (
    <AdminLayout title="Department Management">
      <div className="ent-page">
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>University</span><span className="ent-breadcrumb-sep">›</span>
              <span>Departments</span>
            </div>
            <div className="ent-page-title">Department Management</div>
            <div className="ent-page-subtitle">Manage academic departments, HODs, and faculty assignments</div>
          </div>
          <button className="ent-primary-btn" onClick={openAdd}><IconPlus size={14} /> Add Department</button>
        </div>

        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {[
            { label: 'Total Departments', value: departments.length, color: '#334155', bg: '#f1f5f9', icon: <IconDepartment size={18} /> },
            { label: 'Total Students',    value: departments.reduce((a, d) => a + d.studentCount, 0), color: '#334155', bg: '#f1f5f9', icon: <IconStudent size={18} /> },
            { label: 'Total Lecturers',   value: departments.reduce((a, d) => a + d.lecturerCount, 0), color: '#334155', bg: '#f1f5f9', icon: <IconLecturer size={18} /> },
            { label: 'Total Courses',     value: departments.reduce((a, d) => a + d.courseCount, 0), color: '#334155', bg: '#f1f5f9', icon: <IconCourse size={18} /> },
          ].map(s => (
            <div key={s.label} className="ent-stat-card">
              <div className="ent-stat-accent" style={{ background: s.color }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div className="ent-stat-label">{s.label}</div>
                  <div className="ent-stat-value" style={{ marginTop: 6 }}>{s.value}</div>
                </div>
                <div className="ent-stat-icon" style={{ background: s.bg }}>{s.icon}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="ent-table-wrapper">
          <div className="ent-toolbar">
            <div className="ent-toolbar-left">
              <div className="ent-search">
                
                <input placeholder="Search departments..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <select value={filterFaculty} onChange={e => setFilter(e.target.value)}
                className="ent-filter-btn" style={{ cursor: 'pointer' }}>
                <option value="All">All Faculties</option>
                {faculties.map(f => <option key={f.id}>{f.name.split('Faculty of ')[1] || f.name}</option>)}
              </select>
            </div>
            <div className="ent-toolbar-right">
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{filtered.length} records</span>
            </div>
          </div>
          <table className="ent-table">
            <thead>
              <tr>
                <th>Department</th>
                <th>Code</th>
                <th>Faculty</th>
                <th>Head of Dept (HOD)</th>
                <th>Courses</th>
                <th>Lecturers</th>
                <th>Students</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((d, i) => (
                <tr key={d.id}>
                  <td>
                    <div className="ent-cell-profile">
                      <div className="ent-avatar" style={{ background: avatarColor(i), borderRadius: 8, fontSize: '0.7rem' }}>{d.code}</div>
                      <div className="ent-cell-name">{d.name}</div>
                    </div>
                  </td>
                  <td><span className="ent-badge ent-badge-secondary">{d.code}</span></td>
                  <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem', maxWidth: 160 }}>
                    {d.facultyName.replace('Faculty of ', '')}
                  </td>
                  <td>
                    <div className="ent-cell-profile">
                      <div className="ent-avatar" style={{ width: 28, height: 28, fontSize: '0.62rem', background: '#374151' }}>
                        {d.hod.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase()}
                      </div>
                      <div>
                        <div style={{ fontSize: '0.83rem', fontWeight: 600 }}>{d.hod}</div>
                        <div className="ent-cell-sub">{d.hodEmail}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ fontWeight: 600, color: '#334155' }}>{d.courseCount}</td>
                  <td style={{ fontWeight: 600 }}>{d.lecturerCount}</td>
                  <td style={{ fontWeight: 600, color: '#334155' }}>{d.studentCount}</td>
                  <td>
                    <span className={`ent-badge ${d.status === 'Active' ? 'ent-badge-active' : 'ent-badge-inactive'}`}>
                      <span className="ent-badge-dot" style={{ background: 'currentColor' }} />
                      {d.status}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="ent-action-btn edit" onClick={() => openEdit(d)}>Edit</button>
                      <button className="ent-action-btn danger" onClick={() => setConfirmDelete(d.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={9}>
                  <div className="ent-empty">
                    
                    <div className="ent-empty-title">No departments found</div>
                  </div>
                </td></tr>
              )}
            </tbody>
          </table>
          <div className="ent-pagination">
            <span>Showing {filtered.length} of {departments.length} departments</span>
            <div className="ent-pagination-controls"><button className="ent-page-btn active">1</button></div>
          </div>
        </div>
      </div>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 540, maxWidth: '90vw', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>{editing ? 'Edit Department' : 'Add Department'}</div>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              {[
                { key: 'name', label: 'Department Name', full: true },
                { key: 'code', label: 'Code' },
                { key: 'hod',  label: 'Head of Department' },
                { key: 'hodEmail', label: 'HOD Email', full: true },
              ].map(({ key, label, full }) => (
                <div key={key} style={{ gridColumn: full ? '1 / -1' : 'auto' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{label}</label>
                  <input value={(form as Record<string, unknown>)[key] as string || ''} onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))}
                    style={{ width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' }} />
                </div>
              ))}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Faculty</label>
                <select value={form.facultyId || ''} onChange={e => {
                  const fac = faculties.find(f => f.id === e.target.value);
                  setForm(p => ({ ...p, facultyId: e.target.value, facultyName: fac?.name || '' }));
                }} style={{ width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' }}>
                  {faculties.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Status</label>
                <select value={form.status || 'Active'} onChange={e => setForm(p => ({ ...p, status: e.target.value as Department['status'] }))}
                  style={{ width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' }}>
                  <option>Active</option><option>Inactive</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setShowModal(false)}>Cancel</button>
              <button className="ent-primary-btn" style={{ flex: 2 }} onClick={() => handleSave(Date.now())}>{editing ? 'Save Changes' : 'Add Department'}</button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 24, width: 360, boxShadow: '0 25px 60px rgba(0,0,0,0.3)', textAlign: 'center' }}>
            
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, marginBottom: 8, color: 'var(--text-primary)' }}>Delete Department?</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 20 }}>This cannot be undone.</div>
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
