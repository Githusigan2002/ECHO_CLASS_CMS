import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { SuperAdminLayout } from '../../../layouts/SuperAdminLayout';
import { superAdminDataService, type SuperAdminUniversity } from '../../../services/superAdminDataService';

export const EditUniversityPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  return <UniversityEditor key={id || 'missing'} id={id} />;
};

const UniversityEditor: React.FC<{ id?: string }> = ({ id }) => {
  const navigate = useNavigate();
  const [university] = useState<SuperAdminUniversity | null>(() => id ? superAdminDataService.getUniversityById(id) || null : null);
  const [form, setForm] = useState<Partial<SuperAdminUniversity>>(() => university || {});

  if (!university) {
    return (
      <SuperAdminLayout title="Edit University Specs">
        <div style={{ padding: 40, textAlign: 'center' }}>
          <h2>University Tenant Not Found</h2>
          <button className="ent-primary-btn" onClick={() => navigate('/super-admin/universities')}>Back to Universities</button>
        </div>
      </SuperAdminLayout>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;

    superAdminDataService.updateUniversity(id, {
      ...form,
      logo: form.code ? form.code.slice(0, 3).toUpperCase() : university.logo,
    });

    superAdminDataService.addAuditLog({
      user: 'SuperAdmin (Alex Mercer)',
      userEmail: 'alex.mercer@echoclass.com',
      university: form.name || university.name,
      action: `Updated University Specs (${university.code})`,
      module: 'Universities',
      ipAddress: '192.168.1.45',
      status: 'Success',
    });

    navigate('/super-admin/universities');
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 14px', border: '1px solid var(--border)',
    borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)',
    fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit',
  };

  return (
    <SuperAdminLayout title={`Edit ${university.name}`}>
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Platform Governance</span><span className="ent-breadcrumb-sep">›</span>
              <span>Universities</span><span className="ent-breadcrumb-sep">›</span>
              <span>Edit Specs</span>
            </div>
            <div className="ent-page-title">Edit University Specifications</div>
            <div className="ent-page-subtitle">Configure limits, subscription plan, and tenant status for {university.name}</div>
          </div>
          <button className="ent-secondary-btn" onClick={() => navigate('/super-admin/universities')}>
            ← Back to Universities
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 28, maxWidth: 800 }}>
          <div style={{ fontWeight: 700, fontSize: '1rem', color: '#334155', marginBottom: 16 }}>1. Institution Information</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>University Name</label>
              <input value={form.name || ''} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>University Code</label>
              <input value={form.code || ''} onChange={e => setForm(p => ({ ...p, code: e.target.value }))} required style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Country</label>
              <input value={form.country || ''} onChange={e => setForm(p => ({ ...p, country: e.target.value }))} required style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>City</label>
              <input value={form.city || ''} onChange={e => setForm(p => ({ ...p, city: e.target.value }))} required style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Official Email</label>
              <input type="email" value={form.email || ''} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} required style={inputStyle} />
            </div>
          </div>

          <div style={{ fontWeight: 700, fontSize: '1rem', color: '#334155', marginBottom: 16 }}>2. Subscription Plan & Quotas</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Subscription Plan Tier</label>
              <select value={form.subscriptionPlan || 'Professional'} onChange={e => setForm(p => ({ ...p, subscriptionPlan: e.target.value as SuperAdminUniversity['subscriptionPlan'] }))} style={inputStyle}>
                <option value="Starter">Starter ($499/mo)</option>
                <option value="Professional">Professional ($1,299/mo)</option>
                <option value="Enterprise">Enterprise ($2,999/mo)</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Status</label>
              <select value={form.status || 'Active'} onChange={e => setForm(p => ({ ...p, status: e.target.value as SuperAdminUniversity['status'] }))} style={inputStyle}>
                <option value="Active">Active</option>
                <option value="Pending">Pending Approval</option>
                <option value="Suspended">Suspended</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Max Student Capacity</label>
              <input type="number" value={form.maxStudentCapacity || 5000} onChange={e => setForm(p => ({ ...p, maxStudentCapacity: Number(e.target.value) }))} style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Max Cloud Storage Quota (GB)</label>
              <input type="number" value={form.maxStorageGB || 500} onChange={e => setForm(p => ({ ...p, maxStorageGB: Number(e.target.value) }))} style={inputStyle} />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 12, marginTop: 32 }}>
            <button type="button" className="ent-secondary-btn" onClick={() => navigate('/super-admin/universities')}>Cancel</button>
            <button type="submit" className="ent-primary-btn" style={{ background: '#2563eb' }}>Save Specifications</button>
          </div>
        </form>
      </div>
    </SuperAdminLayout>
  );
};
