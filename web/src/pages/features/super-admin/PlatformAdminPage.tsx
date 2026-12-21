import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { adminDataService, type University } from '../../../services/adminDataService';
import {
  IconUniversity, IconCheck, IconStudent, IconPlus,
  IconSearch, IconEdit, IconTrash, IconDollar, IconGlobe, IconFileText
} from '../../../components/common/Icons';

const planPricing: Record<University['subscriptionPlan'], number> = {
  Starter: 499,
  Professional: 1299,
  Enterprise: 2999,
};

const planColors: Record<University['subscriptionPlan'], string> = {
  Starter: '#6B7280',
  Professional: '#1E3A5F',
  Enterprise: '#374151',
};

const statusColors: Record<University['status'], string> = {
  Active: '#10b981',
  Trial: '#f59e0b',
  Suspended: '#ef4444',
};

interface AuditLog {
  id: string;
  timestamp: string;
  action: string;
  tenant: string;
  actor: string;
  severity: 'Info' | 'Warning' | 'Critical';
}

const initialAuditLogs: AuditLog[] = [
  { id: 'log-1', timestamp: '2026-08-03 14:15', action: 'Tenant Onboarded (Apex Institute of Technology)', tenant: 'Apex Tech', actor: 'SuperAdmin (Platform)', severity: 'Info' },
  { id: 'log-2', timestamp: '2026-08-03 11:30', action: 'Subscription Plan Upgraded to Enterprise', tenant: 'St. Jude College', actor: 'Dr. Elizabeth Taylor', severity: 'Info' },
  { id: 'log-3', timestamp: '2026-08-02 18:45', action: 'Tenant Suspended due to Billing Overdue', tenant: 'Horizon International', actor: 'System (Billing Automated)', severity: 'Warning' },
  { id: 'log-4', timestamp: '2026-08-01 09:20', action: 'Security Audit Log Cleared & Archived', tenant: 'EchoTech University', actor: 'Prof. James Wilson', severity: 'Info' },
];

export const PlatformAdminPage: React.FC = () => {
  const navigate = useNavigate();
  const [universities, setUniversities] = useState<University[]>(() => adminDataService.getUniversities());
  const [activeTab, setActiveTab]       = useState<'universities' | 'plans' | 'audit'>('universities');
  const [search, setSearch]             = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterPlan, setFilterPlan]     = useState('All');
  
  // Modal states
  const [showModal, setShowModal]       = useState(false);
  const [editing, setEditing]           = useState<University | null>(null);
  const [form, setForm]                 = useState<Partial<University>>({});
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return universities.filter(u => {
      const matchSearch =
        u.name.toLowerCase().includes(search.toLowerCase()) ||
        u.code.toLowerCase().includes(search.toLowerCase()) ||
        u.city.toLowerCase().includes(search.toLowerCase()) ||
        u.country.toLowerCase().includes(search.toLowerCase()) ||
        u.adminName.toLowerCase().includes(search.toLowerCase());

      const matchStatus = filterStatus === 'All' || u.status === filterStatus;
      const matchPlan   = filterPlan   === 'All' || u.subscriptionPlan === filterPlan;

      return matchSearch && matchStatus && matchPlan;
    });
  }, [universities, search, filterStatus, filterPlan]);

  // Analytics Metrics
  const totalTenants      = universities.length;
  const activeTenants     = universities.filter(u => u.status === 'Active').length;
  const totalStudents     = universities.reduce((acc, u) => acc + u.currentStudents, 0);
  const totalMRR          = universities
    .filter(u => u.status === 'Active' || u.status === 'Trial')
    .reduce((acc, u) => acc + planPricing[u.subscriptionPlan], 0);

  const openAdd = () => {
    setEditing(null);
    setForm({
      status: 'Active',
      subscriptionPlan: 'Professional',
      maxStudents: 5000,
      currentStudents: 0,
      establishedYear: new Date().getFullYear(),
      country: 'Sri Lanka',
    });
    setShowModal(true);
  };

  const openEdit = (u: University) => {
    setEditing(u);
    setForm({ ...u });
    setShowModal(true);
  };

  const toggleStatus = (id: string) => {
    const updated = universities.map(u => {
      if (u.id === id) {
        const nextStatus: University['status'] = u.status === 'Active' ? 'Suspended' : 'Active';
        return { ...u, status: nextStatus };
      }
      return u;
    });
    setUniversities(updated);
    adminDataService.saveUniversities(updated);
  };

  const save = () => {
    if (!form.name || !form.code || !form.adminEmail) return;
    let updated: University[];
    if (editing) {
      updated = universities.map(u => u.id === editing.id ? { ...editing, ...form } as University : u);
    } else {
      const newUniv: University = {
        id: `u${Date.now()}`,
        name: form.name!,
        code: form.code!.toUpperCase(),
        address: form.address || '',
        city: form.city || '',
        country: form.country || '',
        website: form.website || '',
        adminName: form.adminName || 'Admin',
        adminEmail: form.adminEmail!,
        adminPhone: form.adminPhone || '',
        subscriptionPlan: (form.subscriptionPlan as University['subscriptionPlan']) || 'Starter',
        maxStudents: form.maxStudents || 1000,
        currentStudents: form.currentStudents || 0,
        establishedYear: form.establishedYear || new Date().getFullYear(),
        status: (form.status as University['status']) || 'Active',
      };
      updated = [...universities, newUniv];
    }
    setUniversities(updated);
    adminDataService.saveUniversities(updated);
    setShowModal(false);
  };

  const deleteItem = (id: string) => {
    const updated = universities.filter(u => u.id !== id);
    setUniversities(updated);
    adminDataService.saveUniversities(updated);
    setConfirmDelete(null);
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '9px 12px',
    border: '1px solid var(--border)',
    borderRadius: 8,
    background: 'var(--bg-element)',
    color: 'var(--text-primary)',
    fontSize: '0.875rem',
    outline: 'none',
    fontFamily: 'inherit',
  };

  return (
    <AdminLayout title="Platform Administration">
      <div className="ent-page">
        {/* Banner */}
        <div style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
          borderRadius: 14, padding: '20px 24px', marginBottom: 24, color: '#334155',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          boxShadow: 'var(--shadow-md)', border: '1px solid rgba(255,255,255,0.08)'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span className="ent-badge" style={{ background: 'rgba(99,102,241,0.25)', color: '#334155', fontSize: '0.7rem' }}>
                SUPER ADMIN GOVERNANCE MODE
              </span>
              <span className="ent-badge" style={{ background: 'rgba(16,185,129,0.2)', color: '#334155', fontSize: '0.7rem' }}>
                Multi-Tenant SaaS Platform
              </span>
            </div>
            <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.4rem' }}>
              Platform Super Administration
            </div>
            <div style={{ fontSize: '0.8rem', opacity: 0.8, marginTop: 2 }}>
              Central governance portal for tenant universities, SaaS subscriptions, platform analytics & compliance.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="ent-secondary-btn" onClick={() => navigate('/admin/dashboard')} style={{ background: 'rgba(255,255,255,0.1)', color: '#334155', border: '1px solid rgba(255,255,255,0.2)' }}>
              View Active Tenant Context
            </button>
            <button className="ent-primary-btn" onClick={openAdd}>
              <IconPlus size={14} /> Onboard University
            </button>
          </div>
        </div>

        {/* Analytics KPIs */}
        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 24 }}>
          {[
            { label: 'Total Universities', value: totalTenants, color: '#334155', bg: '#f1f5f9', icon: <IconUniversity size={18} />, sub: `${activeTenants} Active Tenants` },
            { label: 'Platform Students',  value: totalStudents.toLocaleString(), color: '#334155', bg: '#f1f5f9', icon: <IconStudent size={18} />, sub: 'Enrolled platform-wide' },
            { label: 'Est. Platform MRR',  value: `$${totalMRR.toLocaleString()}/mo`, color: '#334155', bg: '#f1f5f9', icon: <IconDollar size={18} />, sub: 'SaaS recurring revenue' },
            { label: 'Active Tiers',       value: `${activeTenants}/${totalTenants}`, color: '#334155', bg: '#f1f5f9', icon: <IconGlobe size={18} />, sub: 'Healthy tenant status' },
          ].map(s => (
            <div key={s.label} className="ent-stat-card">
              <div className="ent-stat-accent" style={{ background: s.color }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div className="ent-stat-label">{s.label}</div>
                  <div className="ent-stat-value" style={{ marginTop: 6, fontSize: '1.4rem' }}>{s.value}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>{s.sub}</div>
                </div>
                <div className="ent-stat-icon" style={{ background: s.bg }}>{s.icon}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Platform View Mode Tabs */}
        <div style={{ display: 'flex', gap: 10, borderBottom: '1px solid var(--border)', marginBottom: 20 }}>
          {[
            { id: 'universities', label: 'Tenant Universities', icon: <IconUniversity size={15} /> },
            { id: 'plans',        label: 'Subscription Tiers & Limits', icon: <IconDollar size={15} /> },
            { id: 'audit',        label: 'Platform Audit Logs', icon: <IconFileText size={15} /> },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '10px 16px', border: 'none', background: 'transparent',
                borderBottom: activeTab === tab.id ? '2px solid var(--brand-primary)' : '2px solid transparent',
                color: activeTab === tab.id ? 'var(--brand-primary)' : 'var(--text-muted)',
                fontWeight: activeTab === tab.id ? 700 : 500,
                fontSize: '0.875rem', cursor: 'pointer', fontFamily: 'inherit',
                transition: 'all 0.15s ease',
              }}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Tenant Universities Table */}
        {activeTab === 'universities' && (
          <div className="ent-table-wrapper">
            <div className="ent-toolbar">
              <div className="ent-toolbar-left">
                <div className="ent-search">
                  <IconSearch size={15} />
                  <input placeholder="Search university, code, city, country..." value={search} onChange={e => setSearch(e.target.value)} />
                </div>
                <select value={filterPlan} onChange={e => setFilterPlan(e.target.value)} className="ent-filter-btn" style={{ cursor: 'pointer' }}>
                  <option value="All">All Plans</option>
                  <option value="Starter">Starter ($499)</option>
                  <option value="Professional">Professional ($1,299)</option>
                  <option value="Enterprise">Enterprise ($2,999)</option>
                </select>
                <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="ent-filter-btn" style={{ cursor: 'pointer' }}>
                  <option value="All">All Statuses</option>
                  <option value="Active">Active</option>
                  <option value="Trial">Trial</option>
                  <option value="Suspended">Suspended</option>
                </select>
              </div>
              <div className="ent-toolbar-right">
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{filtered.length} universities registered</span>
              </div>
            </div>

            <table className="ent-table">
              <thead>
                <tr>
                  <th>University</th>
                  <th>Code</th>
                  <th>Plan Tier</th>
                  <th>Location</th>
                  <th>Admin Contact</th>
                  <th>Enrolled / Capacity</th>
                  <th>Established</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(u => {
                  const usage = Math.round((u.currentStudents / u.maxStudents) * 100);
                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="ent-cell-profile">
                          <div className="ent-avatar" style={{ background: planColors[u.subscriptionPlan], borderRadius: 8, fontSize: '0.7rem' }}>
                            {u.code.slice(0, 3)}
                          </div>
                          <div>
                            <div className="ent-cell-name">{u.name}</div>
                            <a href={u.website} target="_blank" rel="noreferrer" className="ent-cell-sub" style={{ textDecoration: 'none', color: '#334155' }}>
                              {u.website}
                            </a>
                          </div>
                        </div>
                      </td>
                      <td><span className="ent-badge ent-badge-secondary">{u.code}</span></td>
                      <td>
                        <span className="ent-badge" style={{ background: `${planColors[u.subscriptionPlan]}15`, color: planColors[u.subscriptionPlan], fontWeight: 700 }}>
                          {u.subscriptionPlan} (${planPricing[u.subscriptionPlan]}/mo)
                        </span>
                      </td>
                      <td style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                        {u.city}, {u.country}
                      </td>
                      <td>
                        <div style={{ fontSize: '0.83rem', fontWeight: 600 }}>{u.adminName}</div>
                        <div className="ent-cell-sub">{u.adminEmail}</div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 100 }}>
                          <div style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                            {u.currentStudents.toLocaleString()} <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>/ {u.maxStudents.toLocaleString()}</span>
                          </div>
                          <div style={{ width: '100%', height: 4, background: 'var(--bg-element)', borderRadius: 2 }}>
                            <div style={{ width: `${Math.min(usage, 100)}%`, height: '100%', background: usage > 90 ? '#ef4444' : usage > 70 ? '#f59e0b' : '#10b981', borderRadius: 2 }} />
                          </div>
                        </div>
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.83rem' }}>{u.establishedYear}</td>
                      <td>
                        <span className="ent-badge" style={{ background: `${statusColors[u.status]}15`, color: statusColors[u.status], fontWeight: 700 }}>
                          <span className="ent-badge-dot" style={{ background: 'currentColor' }} />
                          {u.status}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <button className="ent-action-btn edit" onClick={() => openEdit(u)} title="Edit University Specs">
                            <IconEdit size={14} />
                          </button>
                          <button
                            onClick={() => toggleStatus(u.id)}
                            style={{
                              fontSize: '0.72rem', padding: '3px 8px', borderRadius: 6,
                              border: `1px solid ${u.status === 'Active' ? '#ef4444' : '#10b981'}`,
                              background: 'transparent',
                              color: u.status === 'Active' ? '#ef4444' : '#10b981',
                              cursor: 'pointer', fontWeight: 600, fontFamily: 'inherit'
                            }}
                          >
                            {u.status === 'Active' ? 'Suspend' : 'Activate'}
                          </button>
                          <button className="ent-action-btn danger" onClick={() => setConfirmDelete(u.id)} title="Delete Tenant">
                            <IconTrash size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={9}>
                      <div className="ent-empty">
                        <div className="ent-empty-icon"><IconUniversity size={28} /></div>
                        <div className="ent-empty-title">No tenant universities found</div>
                        <div className="ent-empty-text">Click "Onboard University" to add a new tenant.</div>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <div className="ent-pagination">
              <span>Showing {filtered.length} of {universities.length} platform tenants</span>
              <div className="ent-pagination-controls"><button className="ent-page-btn active">1</button></div>
            </div>
          </div>
        )}

        {/* Tab 2: Subscription Plans Overview */}
        {activeTab === 'plans' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20 }}>
            {[
              {
                name: 'Starter', price: '$499/mo', color: '#334155',
                studentLimit: 'Up to 1,000 Students',
                features: ['Basic Classroom Management', 'LocalStorage Data Model', 'Email Support', 'Single Faculty Support'],
                count: universities.filter(u => u.subscriptionPlan === 'Starter').length,
              },
              {
                name: 'Professional', price: '$1,299/mo', color: '#334155',
                studentLimit: 'Up to 5,000 Students', popular: true,
                features: ['Multi-Faculty & Departments', 'AI Attendance Analytics', '24/7 Priority Support', 'Automated Grading Engine', 'Timetable Generator'],
                count: universities.filter(u => u.subscriptionPlan === 'Professional').length,
              },
              {
                name: 'Enterprise', price: '$2,999/mo', color: '#334155',
                studentLimit: 'Up to 15,000+ Students',
                features: ['Unlimited Faculties & Batches', 'Dedicated MongoDB Cluster', 'Custom SLA & Onboarding', 'Harassment Safeguard Module', 'Full API Access'],
                count: universities.filter(u => u.subscriptionPlan === 'Enterprise').length,
              },
            ].map(plan => (
              <div key={plan.name} style={{
                background: 'var(--bg-card)', border: `2px solid ${plan.color}`,
                borderRadius: 16, padding: 24, position: 'relative', boxShadow: 'var(--shadow-sm)'
              }}>
                {plan.popular && (
                  <span style={{
                    position: 'absolute', top: -12, right: 20,
                    background: plan.color, color: '#334155', fontSize: '0.65rem',
                    fontWeight: 800, padding: '3px 10px', borderRadius: 12,
                    textTransform: 'uppercase', letterSpacing: '0.05em'
                  }}>
                    MOST POPULAR
                  </span>
                )}
                <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.2rem', color: plan.color }}>{plan.name}</div>
                <div style={{ fontSize: '1.8rem', fontWeight: 800, fontFamily: 'Outfit', color: 'var(--text-primary)', margin: '8px 0 2px' }}>{plan.price}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 16 }}>{plan.studentLimit}</div>
                
                <div style={{ padding: '8px 12px', background: 'var(--bg-element)', borderRadius: 8, fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 16 }}>
                  Active Tenants: <span style={{ color: plan.color, fontWeight: 800 }}>{plan.count} University</span>
                </div>

                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {plan.features.map(f => (
                    <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      <IconCheck size={14} /> {f}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Tab 3: Platform Audit Logs */}
        {activeTab === 'audit' && (
          <div className="ent-table-wrapper">
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', fontFamily: 'Outfit', fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>
              Real-Time Platform Governance Audit Log
            </div>
            <table className="ent-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Action Event</th>
                  <th>Tenant Context</th>
                  <th>Triggered By</th>
                  <th>Severity</th>
                </tr>
              </thead>
              <tbody>
                {initialAuditLogs.map(log => (
                  <tr key={log.id}>
                    <td style={{ fontFamily: 'monospace', fontSize: '0.8rem', color: 'var(--text-muted)' }}>{log.timestamp}</td>
                    <td style={{ fontWeight: 600, fontSize: '0.875rem' }}>{log.action}</td>
                    <td><span className="ent-badge ent-badge-secondary">{log.tenant}</span></td>
                    <td style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>{log.actor}</td>
                    <td>
                      <span className={`ent-badge ${log.severity === 'Info' ? 'ent-badge-active' : log.severity === 'Warning' ? 'ent-badge-inactive' : 'ent-badge-danger'}`}>
                        {log.severity}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Onboard / Edit University Modal */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 560, maxWidth: '90vw', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
                {editing ? 'Edit University Tenant Specs' : 'Onboard New University Tenant'}
              </div>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>University Name</label>
                <input value={form.name || ''} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Stanford Technology Institute" style={inputStyle} />
              </div>
              {[
                { key: 'code', label: 'University Code (e.g. STI)' },
                { key: 'website', label: 'Website URL' },
                { key: 'city', label: 'City' },
                { key: 'country', label: 'Country' },
                { key: 'adminName', label: 'Primary Admin Name' },
                { key: 'adminEmail', label: 'Primary Admin Email' },
                { key: 'adminPhone', label: 'Admin Phone' },
                { key: 'establishedYear', label: 'Established Year', type: 'number' },
                { key: 'maxStudents', label: 'Max Student Capacity', type: 'number' },
                { key: 'currentStudents', label: 'Enrolled Students', type: 'number' },
              ].map(({ key, label, type }) => (
                <div key={key}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{label}</label>
                  <input type={type || 'text'} value={(form as Record<string, unknown>)[key] as string || ''}
                    onChange={e => setForm(p => ({ ...p, [key]: type === 'number' ? Number(e.target.value) : e.target.value }))}
                    style={inputStyle} />
                </div>
              ))}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Subscription Plan</label>
                <select value={form.subscriptionPlan || 'Professional'} onChange={e => setForm(p => ({ ...p, subscriptionPlan: e.target.value as University['subscriptionPlan'] }))} style={inputStyle}>
                  <option>Starter</option>
                  <option>Professional</option>
                  <option>Enterprise</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Status</label>
                <select value={form.status || 'Active'} onChange={e => setForm(p => ({ ...p, status: e.target.value as University['status'] }))} style={inputStyle}>
                  <option>Active</option>
                  <option>Trial</option>
                  <option>Suspended</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setShowModal(false)}>Cancel</button>
              <button className="ent-primary-btn" style={{ flex: 2 }} onClick={save}>{editing ? 'Save Changes' : 'Onboard University'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 24, width: 380, textAlign: 'center', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(239,68,68,0.1)', color: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
              <IconTrash size={22} />
            </div>
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, marginBottom: 8, color: 'var(--text-primary)', fontSize: '1rem' }}>Delete University Tenant?</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 20 }}>
              This will permanently delete the university tenant and all associated data records across the platform.
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setConfirmDelete(null)}>Cancel</button>
              <button onClick={() => deleteItem(confirmDelete)} style={{ flex: 1, padding: '8px', background: '#ef4444', color: '#334155', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontFamily: 'inherit' }}>Delete Tenant</button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
