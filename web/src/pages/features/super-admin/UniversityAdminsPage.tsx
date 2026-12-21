import React, { useState, useMemo } from 'react';
import { SuperAdminLayout } from '../../../layouts/SuperAdminLayout';
import { superAdminDataService, type UniversityAdmin } from '../../../services/superAdminDataService';
import {
  IconLecturer, IconCheck, IconPlus, IconSearch,
  IconEdit, IconTrash, IconGlobe
} from '../../../components/common/Icons';

export const UniversityAdminsPage: React.FC = () => {
  const [admins, setAdmins]             = useState<UniversityAdmin[]>(() => superAdminDataService.getAdmins());
  const universities                   = useMemo(() => superAdminDataService.getUniversities(), []);
  const [search, setSearch]             = useState('');
  const [filterUniv, setFilterUniv]     = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  
  // Modal State
  const [showModal, setShowModal]       = useState(false);
  const [editing, setEditing]           = useState<UniversityAdmin | null>(null);
  const [form, setForm]                 = useState<Partial<UniversityAdmin>>({});
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return admins.filter(a => {
      const matchSearch =
        a.name.toLowerCase().includes(search.toLowerCase()) ||
        a.email.toLowerCase().includes(search.toLowerCase()) ||
        a.universityName.toLowerCase().includes(search.toLowerCase());
      const matchUniv   = filterUniv === 'All' || a.universityId === filterUniv;
      const matchStatus = filterStatus === 'All' || a.status === filterStatus;
      return matchSearch && matchUniv && matchStatus;
    });
  }, [admins, search, filterUniv, filterStatus]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      status: 'Active',
      role: 'Primary Admin',
      universityId: universities[0]?.id || '',
      universityName: universities[0]?.name || '',
    });
    setShowModal(true);
  };

  const openEdit = (a: UniversityAdmin) => {
    setEditing(a);
    setForm({ ...a });
    setShowModal(true);
  };

  const toggleStatus = (id: string) => {
    const target = admins.find(a => a.id === id);
    if (!target) return;
    const nextStatus = target.status === 'Active' ? 'Inactive' : 'Active';
    superAdminDataService.updateAdmin(id, { status: nextStatus });
    setAdmins(superAdminDataService.getAdmins());
  };

  const resetPassword = (a: UniversityAdmin) => {
    setResetSuccess(`Password reset link sent to ${a.email} successfully.`);
    setTimeout(() => setResetSuccess(null), 4000);
  };

  const save = () => {
    if (!form.name || !form.email || !form.universityId) return;
    const selectedUniv = universities.find(u => u.id === form.universityId);
    const initials = form.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();

    if (editing) {
      superAdminDataService.updateAdmin(editing.id, {
        ...form,
        photo: initials,
        universityName: selectedUniv?.name || form.universityName,
      });
    } else {
      superAdminDataService.addAdmin({
        photo: initials || 'AD',
        name: form.name!,
        email: form.email!,
        phone: form.phone || '',
        universityId: form.universityId!,
        universityName: selectedUniv?.name || '',
        role: (form.role as UniversityAdmin['role']) || 'Primary Admin',
        status: (form.status as UniversityAdmin['status']) || 'Active',
      });
    }
    setAdmins(superAdminDataService.getAdmins());
    setShowModal(false);
  };

  const deleteAdmin = (id: string) => {
    if (window.confirm('Are you sure you want to remove this administrator account?')) {
      superAdminDataService.deleteAdmin(id);
      setAdmins(superAdminDataService.getAdmins());
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '9px 12px', border: '1px solid var(--border)',
    borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)',
    fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit',
  };

  return (
    <SuperAdminLayout title="University Administrators">
      <div style={{ padding: '24px 28px' }}>
        {/* Header */}
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Platform Governance</span><span className="ent-breadcrumb-sep">›</span>
              <span>Administrators</span>
            </div>
            <div className="ent-page-title">University Administrators</div>
            <div className="ent-page-subtitle">Manage administrative user accounts assigned to university SaaS tenants</div>
          </div>
          <button className="ent-primary-btn" onClick={openAdd} style={{ background: '#2563eb' }}>
            <IconPlus size={14} /> Create Administrator
          </button>
        </div>

        {/* Success Alert */}
        {resetSuccess && (
          <div style={{
            background: 'rgba(34,197,94,0.1)', border: '1px solid #16a34a',
            color: '#334155', padding: '10px 16px', borderRadius: 8,
            marginBottom: 20, fontSize: '0.875rem', fontWeight: 600
          }}>
            {resetSuccess}
          </div>
        )}

        {/* Stats Grid */}
        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 20 }}>
          {[
            { label: 'Total Administrators', value: admins.length, color: '#334155', bg: '#f1f5f9', icon: <IconLecturer size={18} /> },
            { label: 'Active Admins',        value: admins.filter(a => a.status === 'Active').length, color: '#334155', bg: '#f1f5f9', icon: <IconCheck size={18} /> },
            { label: 'Assigned Universities',value: new Set(admins.map(a => a.universityId)).size, color: '#334155', bg: '#f1f5f9', icon: <IconGlobe size={18} /> },
          ].map(s => (
            <div key={s.label} className="ent-stat-card">
              <div className="ent-stat-accent" style={{ background: s.color }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div className="ent-stat-label">{s.label}</div>
                  <div className="ent-stat-value" style={{ marginTop: 6, fontSize: '1.4rem' }}>{s.value}</div>
                </div>
                <div className="ent-stat-icon" style={{ background: s.bg }}>{s.icon}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Table Wrapper */}
        <div className="ent-table-wrapper">
          <div className="ent-toolbar">
            <div className="ent-toolbar-left">
              <div className="ent-search">
                <IconSearch size={15} />
                <input placeholder="Search admin name, email, university..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <select value={filterUniv} onChange={e => setFilterUniv(e.target.value)} className="ent-filter-btn">
                <option value="All">All Universities</option>
                {universities.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
              <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="ent-filter-btn">
                <option value="All">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            <div className="ent-toolbar-right">
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{filtered.length} administrators listed</span>
            </div>
          </div>

          <table className="ent-table">
            <thead>
              <tr>
                <th>Administrator</th>
                <th>Email</th>
                <th>University Tenant</th>
                <th>Role</th>
                <th>Last Login</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(a => (
                <tr key={a.id}>
                  <td>
                    <div className="ent-cell-profile">
                      <div className="ent-avatar" style={{ background: '#2563eb', fontSize: '0.7rem' }}>
                        {a.photo}
                      </div>
                      <div>
                        <div className="ent-cell-name">{a.name}</div>
                        <div className="ent-cell-sub">{a.phone}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ fontSize: '0.83rem', fontWeight: 600 }}>{a.email}</td>
                  <td style={{ fontSize: '0.83rem', color: '#334155', fontWeight: 600 }}>{a.universityName}</td>
                  <td><span className="ent-badge ent-badge-info">{a.role}</span></td>
                  <td style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{a.lastLogin}</td>
                  <td>
                    <span className={`ent-badge ${a.status === 'Active' ? 'ent-badge-active' : 'ent-badge-inactive'}`}>
                      {a.status}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <button className="ent-action-btn edit" onClick={() => openEdit(a)} title="Edit Admin">
                        <IconEdit size={14} />
                      </button>
                      <button
                        onClick={() => resetPassword(a)}
                        style={{ padding: '3px 8px', background: 'var(--bg-element)', border: '1px solid var(--border)', color: 'var(--text-primary)', borderRadius: 6, fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer' }}
                        title="Reset Password"
                      >
                        Reset Pwd
                      </button>
                      <button
                        onClick={() => toggleStatus(a.id)}
                        style={{
                          padding: '3px 8px', borderRadius: 6, fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer',
                          border: `1px solid ${a.status === 'Active' ? '#dc2626' : '#16a34a'}`,
                          background: 'transparent',
                          color: a.status === 'Active' ? '#dc2626' : '#16a34a',
                        }}
                      >
                        {a.status === 'Active' ? 'Deactivate' : 'Activate'}
                      </button>
                      <button className="ent-action-btn danger" onClick={() => deleteAdmin(a.id)} title="Delete Admin Account">
                        <IconTrash size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="ent-empty">
                      <div className="ent-empty-icon"><IconLecturer size={28} /></div>
                      <div className="ent-empty-title">No administrators found</div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Admin Modal */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 480, maxWidth: '90vw', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
                {editing ? 'Edit University Administrator' : 'Create University Administrator'}
              </div>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Full Name</label>
                <input value={form.name || ''} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Dr. Sarah Chen" required style={inputStyle} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Email Address</label>
                <input type="email" value={form.email || ''} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="admin@..." required style={inputStyle} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Phone Number</label>
                <input value={form.phone || ''} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} style={inputStyle} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Assigned University Tenant</label>
                <select value={form.universityId || ''} onChange={e => setForm(p => ({ ...p, universityId: e.target.value }))} style={inputStyle}>
                  {universities.map(u => <option key={u.id} value={u.id}>{u.name} ({u.code})</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Role Title</label>
                <select value={form.role || 'Primary Admin'} onChange={e => setForm(p => ({ ...p, role: e.target.value as UniversityAdmin['role'] }))} style={inputStyle}>
                  <option value="Primary Admin">Primary Admin</option>
                  <option value="Secondary Admin">Secondary Admin</option>
                  <option value="System Operator">System Operator</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Status</label>
                <select value={form.status || 'Active'} onChange={e => setForm(p => ({ ...p, status: e.target.value as UniversityAdmin['status'] }))} style={inputStyle}>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setShowModal(false)}>Cancel</button>
              <button className="ent-primary-btn" style={{ flex: 2, background: '#2563eb' }} onClick={save}>{editing ? 'Save Changes' : 'Create Account'}</button>
            </div>
          </div>
        </div>
      )}
    </SuperAdminLayout>
  );
};
