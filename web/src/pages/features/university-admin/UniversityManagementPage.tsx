import React, { useState } from 'react';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { adminDataService, type University } from '../../../services/adminDataService';

const PLANS = ['Starter','Professional','Enterprise'] as const;
const STATUSES = ['Active','Suspended','Trial'] as const;

export const UniversityManagementPage: React.FC = () => {
  const [university, setUniversity] = useState<University>(() => adminDataService.getUniversity());
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<University>({ ...university });
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setUniversity({ ...form });
    adminDataService.saveUniversity(form);
    setEditing(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const field = (key: keyof University, label: string, type = 'text') => (
    <div key={key}>
      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{label}</label>
      {editing ? (
        <input type={type} value={(form[key] ?? '') as string}
          onChange={e => setForm(p => ({ ...p, [key]: type === 'number' ? Number(e.target.value) : e.target.value }))}
          style={{ width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' }} />
      ) : (
        <div style={{ padding: '9px 12px', background: 'var(--bg-element)', borderRadius: 8, fontSize: '0.875rem', color: 'var(--text-primary)', border: '1px solid var(--border)' }}>
          {(university[key] ?? '—') as string}
        </div>
      )}
    </div>
  );

  const usagePercent = Math.round((university.currentStudents / university.maxStudents) * 100);

  return (
    <AdminLayout title="University">
      <div className="ent-page">
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>University</span><span className="ent-breadcrumb-sep">›</span>
              <span>Profile</span>
            </div>
            <div className="ent-page-title">{university.name}</div>
            <div className="ent-page-subtitle">University profile and subscription management</div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            {saved && <span className="ent-badge ent-badge-active" style={{ alignSelf: 'center' }}>Saved</span>}
            {editing ? (
              <>
                <button className="ent-secondary-btn" onClick={() => { setEditing(false); setForm({ ...university }); }}>Cancel</button>
                <button className="ent-primary-btn" onClick={handleSave}>Save Changes</button>
              </>
            ) : (
              <button className="ent-primary-btn" onClick={() => setEditing(true)}>Edit Profile</button>
            )}
          </div>
        </div>

        {/* Subscription Banner */}
        <div style={{
          background: '#1E3A5F',
          borderRadius: 14, padding: 24, marginBottom: 20, color: '#334155',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <div>
            <div style={{ fontSize: '0.75rem', opacity: 0.8, marginBottom: 4 }}>Current Plan</div>
            <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.5rem' }}>{university.subscriptionPlan}</div>
            <div style={{ fontSize: '0.8rem', opacity: 0.85, marginTop: 4 }}>
              {university.currentStudents} / {university.maxStudents} students enrolled
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '2rem', fontFamily: 'Outfit', fontWeight: 800 }}>{usagePercent}%</div>
            <div style={{ fontSize: '0.75rem', opacity: 0.8 }}>Capacity used</div>
            <div style={{ marginTop: 8, width: 160, height: 6, background: 'rgba(255,255,255,0.3)', borderRadius: 3 }}>
              <div style={{ width: `${usagePercent}%`, height: '100%', background: '#fff', borderRadius: 3 }} />
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 24 }}>
          {[
            { label: 'Est. Year',  value: university.establishedYear, icon: '', color: '#334155' },
            { label: 'Students',   value: university.currentStudents, icon: '', color: '#334155' },
            { label: 'Max Capacity', value: university.maxStudents, icon: '', color: '#334155' },
            { label: 'Status',     value: university.status, icon: '', color: university.status === 'Active' ? '#10b981' : '#f59e0b' },
          ].map(s => (
            <div key={s.label} className="ent-stat-card">
              <div className="ent-stat-accent" style={{ background: s.color }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div className="ent-stat-label">{s.label}</div>
                  <div className="ent-stat-value" style={{ marginTop: 6, fontSize: '1.4rem' }}>{s.value}</div>
                </div>
                <div className="ent-stat-icon" style={{ background: `${s.color}15`, fontSize: 18 }}>{s.icon}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Form Sections */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          {/* Basic Info */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 24 }}>
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: 20 }}>
              Basic Information
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {field('name',    'University Name')}
              {field('code',    'University Code')}
              {field('website', 'Website')}
              {field('establishedYear', 'Established Year', 'number')}
              {field('address', 'Address')}
              {field('city',    'City')}
              {field('country', 'Country')}
            </div>
          </div>

          {/* Admin & Subscription */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 24 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: 20 }}>
                Administrator Contact
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {field('adminName',  'Admin Name')}
                {field('adminEmail', 'Admin Email')}
                {field('adminPhone', 'Admin Phone')}
              </div>
            </div>

            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 24 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: 20 }}>
                Subscription & Status
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Subscription Plan</label>
                  {editing ? (
                    <select value={form.subscriptionPlan} onChange={e => setForm(p => ({ ...p, subscriptionPlan: e.target.value as University['subscriptionPlan'] }))}
                      style={{ width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' }}>
                      {PLANS.map(p => <option key={p}>{p}</option>)}
                    </select>
                  ) : (
                    <div style={{ padding: '9px 12px', background: 'var(--bg-element)', borderRadius: 8, fontSize: '0.875rem', border: '1px solid var(--border)' }}>
                      <span className="ent-badge" style={{ background: 'rgba(99,102,241,0.1)', color: '#334155' }}>{university.subscriptionPlan}</span>
                    </div>
                  )}
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Status</label>
                  {editing ? (
                    <select value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value as University['status'] }))}
                      style={{ width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' }}>
                      {STATUSES.map(s => <option key={s}>{s}</option>)}
                    </select>
                  ) : (
                    <div style={{ padding: '9px 12px', background: 'var(--bg-element)', borderRadius: 8, border: '1px solid var(--border)' }}>
                      <span className={`ent-badge ${university.status === 'Active' ? 'ent-badge-active' : 'ent-badge-inactive'}`}>{university.status}</span>
                    </div>
                  )}
                </div>
                {field('maxStudents', 'Max Student Capacity', 'number')}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};
