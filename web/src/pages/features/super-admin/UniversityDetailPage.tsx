import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { SuperAdminLayout } from '../../../layouts/SuperAdminLayout';
import { superAdminDataService } from '../../../services/superAdminDataService';
import {
  IconUniversity, IconCheck, IconStudent,
  IconGlobe, IconEdit} from '../../../components/common/Icons';

export const UniversityDetailPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const university = id ? superAdminDataService.getUniversityById(id) : undefined;
  const admins = superAdminDataService.getAdmins().filter(a => a.universityId === id);

  if (!university) {
    return (
      <SuperAdminLayout title="University Not Found">
        <div style={{ padding: 40, textAlign: 'center' }}>
          <h2>University Tenant Not Found</h2>
          <button className="ent-primary-btn" onClick={() => navigate('/super-admin/universities')} style={{ marginTop: 16 }}>
            ← Back to Universities
          </button>
        </div>
      </SuperAdminLayout>
    );
  }

  const storageUsagePercent = Math.round((university.storageUsedGB / university.maxStorageGB) * 100);
  const studentUsagePercent = Math.round((university.totalStudents / university.maxStudentCapacity) * 100);

  return (
    <SuperAdminLayout title={`${university.name} Specs`}>
      <div style={{ padding: '24px 28px' }}>
        {/* Breadcrumb Header */}
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Platform Governance</span><span className="ent-breadcrumb-sep">›</span>
              <span>Universities</span><span className="ent-breadcrumb-sep">›</span>
              <span>{university.code}</span>
            </div>
            <div className="ent-page-title">{university.name}</div>
            <div className="ent-page-subtitle">{university.city}, {university.country} · Registered on {university.registrationDate}</div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="ent-secondary-btn" onClick={() => navigate('/super-admin/universities')}>
              ← Back to All Tenants
            </button>
            <button className="ent-primary-btn" onClick={() => navigate(`/super-admin/universities/edit/${university.id}`)}>
              <IconEdit size={14} /> Edit University Specs
            </button>
          </div>
        </div>

        {/* Overview Stats */}
        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 24 }}>
          {[
            { label: 'Status', value: university.status, color: university.status === 'Active' ? '#16a34a' : '#dc2626', bg: '#f1f5f9', icon: <IconCheck size={18} /> },
            { label: 'Subscription Plan', value: university.subscriptionPlan, color: '#334155', bg: '#f1f5f9', icon: <IconUniversity size={18} /> },
            { label: 'Enrolled Students', value: `${university.totalStudents} / ${university.maxStudentCapacity}`, color: '#334155', bg: '#f1f5f9', icon: <IconStudent size={18} /> },
            { label: 'Cloud Storage Used', value: `${university.storageUsedGB} GB / ${university.maxStorageGB} GB`, color: '#334155', bg: '#f1f5f9', icon: <IconGlobe size={18} /> },
          ].map(s => (
            <div key={s.label} className="ent-stat-card">
              <div className="ent-stat-accent" style={{ background: s.color }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div className="ent-stat-label">{s.label}</div>
                  <div className="ent-stat-value" style={{ marginTop: 6, fontSize: '1.25rem' }}>{s.value}</div>
                </div>
                <div className="ent-stat-icon" style={{ background: s.bg }}>{s.icon}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Detail Specs Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 24 }}>
          {/* Tenant Specifications Card */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 24 }}>
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)', marginBottom: 16 }}>
              University Tenant Contact & Specs
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>University Code</div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', marginTop: 2 }}>{university.code}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Official Email</div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem', marginTop: 2 }}>{university.email}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Phone Number</div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem', marginTop: 2 }}>{university.phone}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Website URL</div>
                <a href={university.website} target="_blank" rel="noreferrer" style={{ color: '#334155', fontWeight: 600, fontSize: '0.9rem', textDecoration: 'none', display: 'block', marginTop: 2 }}>
                  {university.website}
                </a>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Campus Address</div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem', marginTop: 2 }}>{university.address}, {university.city}, {university.country}</div>
              </div>
            </div>
          </div>

          {/* Quota & Capacity Meter */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 24 }}>
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)', marginBottom: 16 }}>
              Resource Quotas & Allocation
            </div>

            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>Student Capacity ({studentUsagePercent}%)</span>
                <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>{university.totalStudents} / {university.maxStudentCapacity}</span>
              </div>
              <div style={{ width: '100%', height: 8, background: 'var(--bg-element)', borderRadius: 4 }}>
                <div style={{ width: `${studentUsagePercent}%`, height: '100%', background: '#2563eb', borderRadius: 4 }} />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>Cloud Storage Capacity ({storageUsagePercent}%)</span>
                <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>{university.storageUsedGB} GB / {university.maxStorageGB} GB</span>
              </div>
              <div style={{ width: '100%', height: 8, background: 'var(--bg-element)', borderRadius: 4 }}>
                <div style={{ width: `${storageUsagePercent}%`, height: '100%', background: '#9333ea', borderRadius: 4 }} />
              </div>
            </div>
          </div>
        </div>

        {/* Assigned Administrators Section */}
        <div className="ent-table-wrapper">
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
              Assigned University Administrators
            </div>
            <button className="ent-primary-btn" onClick={() => navigate('/super-admin/administrators')} style={{ fontSize: '0.78rem' }}>
              Manage Admins →
            </button>
          </div>

          <table className="ent-table">
            <thead>
              <tr>
                <th>Admin Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Last Login</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {admins.map(a => (
                <tr key={a.id}>
                  <td>
                    <div className="ent-cell-profile">
                      <div className="ent-avatar" style={{ background: '#2563eb', fontSize: '0.7rem' }}>
                        {a.photo}
                      </div>
                      <div className="ent-cell-name">{a.name}</div>
                    </div>
                  </td>
                  <td style={{ fontSize: '0.83rem' }}>{a.email}</td>
                  <td style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>{a.phone}</td>
                  <td><span className="ent-badge ent-badge-info">{a.role}</span></td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{a.lastLogin}</td>
                  <td>
                    <span className={`ent-badge ${a.status === 'Active' ? 'ent-badge-active' : 'ent-badge-inactive'}`}>
                      {a.status}
                    </span>
                  </td>
                </tr>
              ))}
              {admins.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className="ent-empty" style={{ padding: '24px 0' }}>
                      <div className="ent-empty-title" style={{ fontSize: '0.9rem' }}>No administrator assigned to this university</div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </SuperAdminLayout>
  );
};
