import React, { useState, useMemo } from 'react';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { adminDataService, type Faculty } from '../../../services/adminDataService';
import { IconFaculty, IconCheck, IconDepartment, IconPlus } from '../../../components/common/Icons';

const initials = (name: string) =>
  name.split(' ').filter(Boolean).map(n => n[0]).join('').substring(0, 2).toUpperCase();

const avatarColors = ['#374151','#374151','#374151','#374151','#374151','#374151'];
const avatarColor  = (i: number) => avatarColors[i % avatarColors.length];

export const FacultyManagementPage: React.FC = () => {
  const [faculties, setFaculties] = useState<Faculty[]>(() => adminDataService.getFaculties());
  const [search, setSearch]       = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing]     = useState<Faculty | null>(null);
  const [form, setForm] = useState<Partial<Faculty>>({});
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const filtered = useMemo(() =>
    faculties.filter(f =>
      f.name.toLowerCase().includes(search.toLowerCase()) ||
      f.code.toLowerCase().includes(search.toLowerCase()) ||
      f.dean.toLowerCase().includes(search.toLowerCase())
    ), [faculties, search]);

  const openAdd = () => { setEditing(null); setForm({ status: 'Active' }); setShowModal(true); };
  const openEdit = (f: Faculty) => { setEditing(f); setForm({ ...f }); setShowModal(true); };

  const save = () => {
    if (!form.name || !form.code || !form.dean) return;
    let updated: Faculty[];
    if (editing) {
      updated = faculties.map(f => f.id === editing.id ? { ...editing, ...form } as Faculty : f);
    } else {
      const newFac: Faculty = {
        id: `f${Date.now()}`,
        name: form.name!, code: form.code!, dean: form.dean!,
        email: form.email || '', phone: form.phone || '',
        departmentCount: 0,
        status: form.status as Faculty['status'] || 'Active',
        establishedYear: form.establishedYear || new Date().getFullYear(),
      };
      updated = [...faculties, newFac];
    }
    setFaculties(updated);
    adminDataService.saveFaculties(updated);
    setShowModal(false);
  };

  const deleteItem = (id: string) => {
    const updated = faculties.filter(f => f.id !== id);
    setFaculties(updated);
    adminDataService.saveFaculties(updated);
    setConfirmDelete(null);
  };

  return (
    <AdminLayout title="Faculty Management">
      <div className="ent-page">
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>University</span><span className="ent-breadcrumb-sep">›</span>
              <span>Faculties</span>
            </div>
            <div className="ent-page-title">Faculty Management</div>
            <div className="ent-page-subtitle">Manage academic faculties and their deans</div>
          </div>
          <button className="ent-primary-btn" onClick={openAdd}><IconPlus size={14} /> Add Faculty</button>
        </div>

        {/* Stats */}
        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          {[
            { label: 'Total Faculties', value: faculties.length, color: '#334155', bg: '#f1f5f9', icon: <IconFaculty size={18} /> },
            { label: 'Active Faculties', value: faculties.filter(f => f.status === 'Active').length, color: '#334155', bg: '#f1f5f9', icon: <IconCheck size={18} /> },
            { label: 'Total Departments', value: faculties.reduce((a, f) => a + f.departmentCount, 0), color: '#334155', bg: '#f1f5f9', icon: <IconDepartment size={18} /> },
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

        {/* Table */}
        <div className="ent-table-wrapper">
          <div className="ent-toolbar">
            <div className="ent-toolbar-left">
              <div className="ent-search">
                
                <input placeholder="Search faculties..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
            </div>
            <div className="ent-toolbar-right">
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{filtered.length} records</span>
            </div>
          </div>
          <table className="ent-table">
            <thead>
              <tr>
                <th>Faculty</th>
                <th>Code</th>
                <th>Dean</th>
                <th>Email</th>
                <th>Departments</th>
                <th>Est. Year</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((f, i) => (
                <tr key={f.id}>
                  <td>
                    <div className="ent-cell-profile">
                      <div className="ent-avatar" style={{ background: avatarColor(i), borderRadius: 8 }}>{f.code.slice(0,2)}</div>
                      <div>
                        <div className="ent-cell-name">{f.name}</div>
                        <div className="ent-cell-sub">{f.phone}</div>
                      </div>
                    </div>
                  </td>
                  <td><span className="ent-badge ent-badge-secondary">{f.code}</span></td>
                  <td>
                    <div className="ent-cell-profile">
                      <div className="ent-avatar" style={{ width: 28, height: 28, fontSize: '0.65rem', background: '#374151' }}>{initials(f.dean)}</div>
                      <span style={{ fontSize: '0.875rem' }}>{f.dean}</span>
                    </div>
                  </td>
                  <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{f.email}</td>
                  <td style={{ fontWeight: 600 }}>{f.departmentCount}</td>
                  <td style={{ color: 'var(--text-muted)' }}>{f.establishedYear}</td>
                  <td>
                    <span className={`ent-badge ${f.status === 'Active' ? 'ent-badge-active' : 'ent-badge-inactive'}`}>
                      <span className="ent-badge-dot" style={{ background: 'currentColor' }} />
                      {f.status}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="ent-action-btn edit" onClick={() => openEdit(f)} title="Edit">Edit</button>
                      <button className="ent-action-btn danger" onClick={() => setConfirmDelete(f.id)} title="Delete">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={8}>
                  <div className="ent-empty">
                    
                    <div className="ent-empty-title">No faculties found</div>
                    <div className="ent-empty-text">Add your first faculty to get started.</div>
                  </div>
                </td></tr>
              )}
            </tbody>
          </table>
          <div className="ent-pagination">
            <span>Showing {filtered.length} of {faculties.length} faculties</span>
            <div className="ent-pagination-controls">
              <button className="ent-page-btn active">1</button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 520, maxWidth: '90vw', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
                {editing ? 'Edit Faculty' : 'Add New Faculty'}
              </div>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              {[
                { key: 'name',  label: 'Faculty Name', full: true },
                { key: 'code',  label: 'Faculty Code' },
                { key: 'dean',  label: 'Dean Name' },
                { key: 'email', label: 'Email' },
                { key: 'phone', label: 'Phone' },
                { key: 'establishedYear', label: 'Est. Year', type: 'number' },
              ].map(({ key, label, full, type }) => (
                <div key={key} style={{ gridColumn: full ? '1 / -1' : 'auto' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{label}</label>
                  <input
                    type={type || 'text'}
                    value={(form as Record<string, unknown>)[key] as string || ''}
                    onChange={e => setForm(p => ({ ...p, [key]: type === 'number' ? Number(e.target.value) : e.target.value }))}
                    style={{ width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' }}
                  />
                </div>
              ))}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Status</label>
                <select value={form.status || 'Active'} onChange={e => setForm(p => ({ ...p, status: e.target.value as Faculty['status'] }))}
                  style={{ width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' }}>
                  <option>Active</option><option>Inactive</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setShowModal(false)}>Cancel</button>
              <button className="ent-primary-btn" style={{ flex: 2 }} onClick={save}>{editing ? 'Save Changes' : 'Add Faculty'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete */}
      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 24, width: 380, boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ textAlign: 'center', marginBottom: 16 }}>
              
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: 6 }}>Delete Faculty?</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>This action cannot be undone. All associated data will be affected.</div>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setConfirmDelete(null)}>Cancel</button>
              <button onClick={() => deleteItem(confirmDelete)} style={{ flex: 1, padding: '8px', background: '#ef4444', color: '#334155', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: '0.875rem', fontFamily: 'inherit' }}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
