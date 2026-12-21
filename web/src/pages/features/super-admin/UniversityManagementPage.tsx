import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { SuperAdminLayout } from '../../../layouts/SuperAdminLayout';
import { superAdminDataService, type SuperAdminUniversity } from '../../../services/superAdminDataService';
import {
  IconUniversity, IconCheck, IconPlus, IconSearch,
  IconEdit, IconTrash, IconGlobe} from '../../../components/common/Icons';

const planColors: Record<SuperAdminUniversity['subscriptionPlan'], string> = {
  Starter: '#6B7280',
  Professional: '#2563eb',
  Enterprise: '#9333ea',
};

const statusColors: Record<SuperAdminUniversity['status'], string> = {
  Active: '#16a34a',
  Pending: '#d97706',
  Suspended: '#dc2626',
  Rejected: '#64748b',
};

export const UniversityManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const [universities, setUniversities] = useState<SuperAdminUniversity[]>(() => superAdminDataService.getUniversities());
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterPlan, setFilterPlan] = useState('All');
  const [filterCountry, setFilterCountry] = useState('All');
  const [sortBy, setSortBy] = useState<'name' | 'students' | 'date'>('name');

  // Selection for Bulk Actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const countries = useMemo(() => ['All', ...new Set(universities.map(u => u.country))], [universities]);

  const filtered = useMemo(() => {
    return universities
      .filter(u => {
        const ms = u.name.toLowerCase().includes(search.toLowerCase()) ||
          u.code.toLowerCase().includes(search.toLowerCase()) ||
          u.email.toLowerCase().includes(search.toLowerCase()) ||
          u.city.toLowerCase().includes(search.toLowerCase());
        const mStatus = filterStatus === 'All' || u.status === filterStatus;
        const mPlan = filterPlan === 'All' || u.subscriptionPlan === filterPlan;
        const mCountry = filterCountry === 'All' || u.country === filterCountry;
        return ms && mStatus && mPlan && mCountry;
      })
      .sort((a, b) => {
        if (sortBy === 'students') return b.totalStudents - a.totalStudents;
        if (sortBy === 'date') return new Date(b.registrationDate).getTime() - new Date(a.registrationDate).getTime();
        return a.name.localeCompare(b.name);
      });
  }, [universities, search, filterStatus, filterPlan, filterCountry, sortBy]);

  const handleSelectAll = (checked: boolean) => {
    if (checked) setSelectedIds(filtered.map(u => u.id));
    else setSelectedIds([]);
  };

  const handleSelectOne = (id: string, checked: boolean) => {
    if (checked) setSelectedIds(prev => [...prev, id]);
    else setSelectedIds(prev => prev.filter(i => i !== id));
  };

  const updateStatus = (id: string, status: SuperAdminUniversity['status']) => {
    const updated = superAdminDataService.updateUniversity(id, { status });
    if (updated) setUniversities(superAdminDataService.getUniversities());
  };

  const deleteUniversity = (id: string) => {
    superAdminDataService.deleteUniversity(id);
    setUniversities(superAdminDataService.getUniversities());
    setConfirmDelete(null);
  };

  // Bulk operations
  const bulkUpdateStatus = (status: SuperAdminUniversity['status']) => {
    selectedIds.forEach(id => superAdminDataService.updateUniversity(id, { status }));
    setUniversities(superAdminDataService.getUniversities());
    setSelectedIds([]);
  };

  const bulkDelete = () => {
    if (window.confirm(`Are you sure you want to delete ${selectedIds.length} selected universities?`)) {
      selectedIds.forEach(id => superAdminDataService.deleteUniversity(id));
      setUniversities(superAdminDataService.getUniversities());
      setSelectedIds([]);
    }
  };

  return (
    <SuperAdminLayout title="University Management Module">
      <div style={{ padding: '24px 28px' }}>
        {/* Page Header */}
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Platform Governance</span><span className="ent-breadcrumb-sep">›</span>
              <span>Universities</span>
            </div>
            <div className="ent-page-title">University Management</div>
            <div className="ent-page-subtitle">Onboard, approve, configure, suspend, or manage multi-tenant SaaS universities</div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="ent-primary-btn" onClick={() => navigate('/super-admin/universities/register')} style={{ background: '#2563eb' }}>
              <IconPlus size={14} /> Register New University
            </button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 20 }}>
          {[
            { label: 'Total Universities', value: universities.length, color: '#334155', bg: '#f1f5f9', icon: <IconUniversity size={18} /> },
            { label: 'Active Tenants', value: universities.filter(u => u.status === 'Active').length, color: '#334155', bg: '#f1f5f9', icon: <IconCheck size={18} /> },
            { label: 'Pending Approvals', value: universities.filter(u => u.status === 'Pending').length, color: '#334155', bg: '#f1f5f9', icon: <IconGlobe size={18} /> },
            { label: 'Suspended Tenants', value: universities.filter(u => u.status === 'Suspended').length, color: '#334155', bg: '#f1f5f9', icon: <IconTrash size={18} /> },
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

        {/* Bulk Action Bar */}
        {selectedIds.length > 0 && (
          <div style={{
            background: 'rgba(37,99,235,0.08)', border: '1px solid rgba(37,99,235,0.3)',
            borderRadius: 10, padding: '12px 20px', display: 'flex', alignItems: 'center',
            justifyContent: 'space-between', marginBottom: 16
          }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 700, color: '#334155' }}>
              {selectedIds.length} Universities Selected
            </span>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => bulkUpdateStatus('Active')} style={{ padding: '6px 14px', background: '#16a34a', color: '#334155', border: 'none', borderRadius: 6, fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}>
                Bulk Approve / Activate
              </button>
              <button onClick={() => bulkUpdateStatus('Suspended')} style={{ padding: '6px 14px', background: '#d97706', color: '#334155', border: 'none', borderRadius: 6, fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}>
                Bulk Suspend
              </button>
              <button onClick={bulkDelete} style={{ padding: '6px 14px', background: '#dc2626', color: '#334155', border: 'none', borderRadius: 6, fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}>
                Bulk Delete
              </button>
            </div>
          </div>
        )}

        {/* Table Wrapper */}
        <div className="ent-table-wrapper">
          <div className="ent-toolbar">
            <div className="ent-toolbar-left">
              <div className="ent-search">
                <IconSearch size={15} />
                <input placeholder="Search university name, code, email, city..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="ent-filter-btn">
                <option value="All">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Pending">Pending Approval</option>
                <option value="Suspended">Suspended</option>
                <option value="Rejected">Rejected</option>
              </select>
              <select value={filterPlan} onChange={e => setFilterPlan(e.target.value)} className="ent-filter-btn">
                <option value="All">All Subscription Plans</option>
                <option value="Starter">Starter</option>
                <option value="Professional">Professional</option>
                <option value="Enterprise">Enterprise</option>
              </select>
              <select value={filterCountry} onChange={e => setFilterCountry(e.target.value)} className="ent-filter-btn">
                {countries.map(c => <option key={c} value={c}>{c === 'All' ? 'All Countries' : c}</option>)}
              </select>
            </div>
            <div className="ent-toolbar-right">
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Sort by:</span>
              <select value={sortBy} onChange={e => setSortBy(e.target.value as typeof sortBy)} className="ent-filter-btn">
                <option value="name">University Name</option>
                <option value="students">Student Capacity</option>
                <option value="date">Registration Date</option>
              </select>
            </div>
          </div>

          <table className="ent-table">
            <thead>
              <tr>
                <th style={{ width: 40, textAlign: 'center' }}>
                  <input
                    type="checkbox"
                    checked={selectedIds.length === filtered.length && filtered.length > 0}
                    onChange={e => handleSelectAll(e.target.checked)}
                  />
                </th>
                <th>University</th>
                <th>Code</th>
                <th>Country</th>
                <th>Contact</th>
                <th>Status</th>
                <th>Plan Tier</th>
                <th>Registered</th>
                <th>Students</th>
                <th>Lecturers</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(u => (
                <tr key={u.id} style={{ background: selectedIds.includes(u.id) ? 'rgba(37,99,235,0.04)' : undefined }}>
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(u.id)}
                      onChange={e => handleSelectOne(u.id, e.target.checked)}
                    />
                  </td>
                  <td>
                    <div className="ent-cell-profile">
                      <div className="ent-avatar" style={{ background: planColors[u.subscriptionPlan], borderRadius: 8, fontSize: '0.7rem' }}>
                        {u.logo}
                      </div>
                      <div>
                        <div
                          className="ent-cell-name"
                          onClick={() => navigate(`/super-admin/universities/${u.id}`)}
                          style={{ cursor: 'pointer', color: '#334155' }}
                        >
                          {u.name}
                        </div>
                        <div className="ent-cell-sub">{u.city}, {u.country}</div>
                      </div>
                    </div>
                  </td>
                  <td><span className="ent-badge ent-badge-secondary">{u.code}</span></td>
                  <td style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>{u.country}</td>
                  <td>
                    <div style={{ fontSize: '0.83rem', fontWeight: 600 }}>{u.email}</div>
                    <div className="ent-cell-sub">{u.phone}</div>
                  </td>
                  <td>
                    <span className="ent-badge" style={{ background: `${statusColors[u.status]}15`, color: statusColors[u.status], fontWeight: 700 }}>
                      <span className="ent-badge-dot" style={{ background: 'currentColor' }} />
                      {u.status}
                    </span>
                  </td>
                  <td>
                    <span className="ent-badge" style={{ background: `${planColors[u.subscriptionPlan]}15`, color: planColors[u.subscriptionPlan], fontWeight: 700 }}>
                      {u.subscriptionPlan}
                    </span>
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{u.registrationDate}</td>
                  <td style={{ fontWeight: 700, color: '#334155' }}>{u.totalStudents.toLocaleString()}</td>
                  <td style={{ fontWeight: 700, color: '#334155' }}>{u.totalLecturers}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <button className="ent-action-btn edit" onClick={() => navigate(`/super-admin/universities/edit/${u.id}`)} title="Edit University Specs">
                        <IconEdit size={14} />
                      </button>

                      {/* Quick Status Action Buttons */}
                      {u.status === 'Pending' && (
                        <>
                          <button onClick={() => updateStatus(u.id, 'Active')} style={{ padding: '3px 8px', background: '#16a34a', color: '#334155', border: 'none', borderRadius: 6, fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}>
                            Approve
                          </button>
                          <button onClick={() => updateStatus(u.id, 'Rejected')} style={{ padding: '3px 8px', background: '#dc2626', color: '#334155', border: 'none', borderRadius: 6, fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}>
                            Reject
                          </button>
                        </>
                      )}

                      {u.status === 'Active' && (
                        <button onClick={() => updateStatus(u.id, 'Suspended')} style={{ padding: '3px 8px', background: 'transparent', border: '1px solid #dc2626', color: '#334155', borderRadius: 6, fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer' }}>
                          Suspend
                        </button>
                      )}

                      {u.status === 'Suspended' && (
                        <button onClick={() => updateStatus(u.id, 'Active')} style={{ padding: '3px 8px', background: '#16a34a', color: '#334155', border: 'none', borderRadius: 6, fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}>
                          Activate
                        </button>
                      )}

                      <button className="ent-action-btn danger" onClick={() => setConfirmDelete(u.id)} title="Delete University">
                        <IconTrash size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={11}>
                    <div className="ent-empty">
                      <div className="ent-empty-icon"><IconUniversity size={28} /></div>
                      <div className="ent-empty-title">No universities found matching filters</div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          <div className="ent-pagination">
            <span>Showing {filtered.length} of {universities.length} platform universities</span>
            <div className="ent-pagination-controls"><button className="ent-page-btn active">1</button></div>
          </div>
        </div>
      </div>

      {/* Delete Modal */}
      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 24, width: 380, textAlign: 'center', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(239,68,68,0.1)', color: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
              <IconTrash size={22} />
            </div>
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, marginBottom: 8, color: 'var(--text-primary)', fontSize: '1rem' }}>Delete University Tenant?</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 20 }}>
              This will permanently delete the university account and all associated tenant records.
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setConfirmDelete(null)}>Cancel</button>
              <button onClick={() => deleteUniversity(confirmDelete)} style={{ flex: 1, padding: '8px', background: '#ef4444', color: '#334155', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontFamily: 'inherit' }}>Delete Tenant</button>
            </div>
          </div>
        </div>
      )}
    </SuperAdminLayout>
  );
};
