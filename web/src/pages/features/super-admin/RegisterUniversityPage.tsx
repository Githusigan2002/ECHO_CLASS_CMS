import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SuperAdminLayout } from '../../../layouts/SuperAdminLayout';
import { superAdminDataService, type SuperAdminUniversity } from '../../../services/superAdminDataService';

export const RegisterUniversityPage: React.FC = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    code: '',
    country: 'Sri Lanka',
    city: '',
    address: '',
    website: '',
    email: '',
    phone: '',
    status: 'Pending' as SuperAdminUniversity['status'],
    subscriptionPlan: 'Professional' as SuperAdminUniversity['subscriptionPlan'],
    totalStudents: 0,
    totalLecturers: 0,
    totalFaculties: 1,
    maxStudentCapacity: 5000,
    storageUsedGB: 0,
    maxStorageGB: 500,
    adminName: '',
    adminEmail: '',
    adminPhone: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.code || !form.email) return;

    // 1. Create University Record
    const newUniv = superAdminDataService.addUniversity({
      logo: form.code.slice(0, 3).toUpperCase(),
      name: form.name,
      code: form.code.toUpperCase(),
      country: form.country,
      city: form.city,
      address: form.address,
      website: form.website || `https://${form.code.toLowerCase()}.edu`,
      email: form.email,
      phone: form.phone,
      status: form.status,
      subscriptionPlan: form.subscriptionPlan,
      totalStudents: Number(form.totalStudents) || 0,
      totalLecturers: Number(form.totalLecturers) || 0,
      totalFaculties: Number(form.totalFaculties) || 1,
      maxStudentCapacity: Number(form.maxStudentCapacity) || 5000,
      storageUsedGB: 0,
      maxStorageGB: Number(form.maxStorageGB) || 500,
    });

    // 2. Assign Primary Admin Account
    if (form.adminName && form.adminEmail) {
      const initials = form.adminName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
      superAdminDataService.addAdmin({
        photo: initials || 'AD',
        name: form.adminName,
        email: form.adminEmail,
        phone: form.adminPhone || form.phone,
        universityId: newUniv.id,
        universityName: newUniv.name,
        role: 'Primary Admin',
        status: 'Active',
      });
    }

    // 3. Log Audit Action
    superAdminDataService.addAuditLog({
      user: 'SuperAdmin (Alex Mercer)',
      userEmail: 'alex.mercer@echoclass.com',
      university: newUniv.name,
      action: `Registered New University (${newUniv.name})`,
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
    <SuperAdminLayout title="Register University">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Platform Governance</span><span className="ent-breadcrumb-sep">›</span>
              <span>Universities</span><span className="ent-breadcrumb-sep">›</span>
              <span>Register</span>
            </div>
            <div className="ent-page-title">Register New University Tenant</div>
            <div className="ent-page-subtitle">Onboard a new university SaaS account into the platform</div>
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
              <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Oxford Technology Institute" required style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>University Code</label>
              <input value={form.code} onChange={e => setForm(p => ({ ...p, code: e.target.value }))} placeholder="e.g. OTI" required style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Country</label>
              <input value={form.country} onChange={e => setForm(p => ({ ...p, country: e.target.value }))} required style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>City</label>
              <input value={form.city} onChange={e => setForm(p => ({ ...p, city: e.target.value }))} required style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Official Website URL</label>
              <input value={form.website} onChange={e => setForm(p => ({ ...p, website: e.target.value }))} placeholder="https://..." style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Official Email</label>
              <input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} required style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Phone Number</label>
              <input value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} style={inputStyle} />
            </div>
          </div>

          <div style={{ fontWeight: 700, fontSize: '1rem', color: '#334155', marginBottom: 16 }}>2. Subscription Plan & Limits</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Subscription Plan Tier</label>
              <select value={form.subscriptionPlan} onChange={e => setForm(p => ({ ...p, subscriptionPlan: e.target.value as SuperAdminUniversity['subscriptionPlan'] }))} style={inputStyle}>
                <option value="Starter">Starter ($499/mo · 1,000 Capacity)</option>
                <option value="Professional">Professional ($1,299/mo · 5,000 Capacity)</option>
                <option value="Enterprise">Enterprise ($2,999/mo · 15,000 Capacity)</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Initial Registration Status</label>
              <select value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value as SuperAdminUniversity['status'] }))} style={inputStyle}>
                <option value="Active">Active (Instant Activation)</option>
                <option value="Pending">Pending Approval</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Max Student Capacity</label>
              <input type="number" value={form.maxStudentCapacity} onChange={e => setForm(p => ({ ...p, maxStudentCapacity: Number(e.target.value) }))} style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Storage Limit (GB)</label>
              <input type="number" value={form.maxStorageGB} onChange={e => setForm(p => ({ ...p, maxStorageGB: Number(e.target.value) }))} style={inputStyle} />
            </div>
          </div>

          <div style={{ fontWeight: 700, fontSize: '1rem', color: '#334155', marginBottom: 16 }}>3. Primary University Administrator</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Primary Admin Full Name</label>
              <input value={form.adminName} onChange={e => setForm(p => ({ ...p, adminName: e.target.value }))} placeholder="e.g. Prof. Alan Turing" style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Primary Admin Email</label>
              <input type="email" value={form.adminEmail} onChange={e => setForm(p => ({ ...p, adminEmail: e.target.value }))} placeholder="admin@..." style={inputStyle} />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 12, marginTop: 32 }}>
            <button type="button" className="ent-secondary-btn" onClick={() => navigate('/super-admin/universities')}>Cancel</button>
            <button type="submit" className="ent-primary-btn" style={{ background: '#2563eb' }}>Complete Registration</button>
          </div>
        </form>
      </div>
    </SuperAdminLayout>
  );
};
