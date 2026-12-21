import React, { useState } from 'react';
import { SuperAdminLayout } from '../../../layouts/SuperAdminLayout';
import { superAdminDataService, type SuperAdminProfile } from '../../../services/superAdminDataService';
import { IconCheck } from '../../../components/common/Icons';

export const SuperAdminProfilePage: React.FC = () => {
  const [profile, setProfile] = useState<SuperAdminProfile>(() => superAdminDataService.getProfile());
  const [passwords, setPasswords] = useState({ current: '', newPass: '', confirmPass: '' });
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [pwdSuccess, setPwdSuccess]   = useState(false);

  const saveProfileInfo = (e: React.FormEvent) => {
    e.preventDefault();
    superAdminDataService.saveProfile(profile);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const changePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwords.newPass !== passwords.confirmPass) {
      alert('New password and confirm password do not match.');
      return;
    }
    setPwdSuccess(true);
    setPasswords({ current: '', newPass: '', confirmPass: '' });
    setTimeout(() => setPwdSuccess(false), 3000);
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 14px', border: '1px solid var(--border)',
    borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)',
    fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit',
  };

  return (
    <SuperAdminLayout title="Super Admin Profile">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Platform Governance</span><span className="ent-breadcrumb-sep">›</span>
              <span>Profile</span>
            </div>
            <div className="ent-page-title">Super Admin Account Profile</div>
            <div className="ent-page-subtitle">Manage personal profile details, change security password, and view login history</div>
          </div>
        </div>

        {saveSuccess && (
          <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid #16a34a', color: '#334155', padding: '10px 16px', borderRadius: 8, marginBottom: 20, fontSize: '0.875rem', fontWeight: 600 }}>
            Profile information saved successfully!
          </div>
        )}

        {pwdSuccess && (
          <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid #16a34a', color: '#334155', padding: '10px 16px', borderRadius: 8, marginBottom: 20, fontSize: '0.875rem', fontWeight: 600 }}>
            Security password updated successfully!
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
          {/* Profile Card & Info Edit Form */}
          <form onSubmit={saveProfileInfo} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 28 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24, paddingBottom: 20, borderBottom: '1px solid var(--border)' }}>
              <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'linear-gradient(135deg, #2563eb, #1d4ed8)', color: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.4rem' }}>
                {profile.avatar}
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: '1.2rem', fontFamily: 'Outfit' }}>{profile.name}</div>
                <div style={{ fontSize: '0.83rem', color: '#334155', fontWeight: 600 }}>{profile.title}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{profile.department} · {profile.location}</div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Full Name</label>
                <input value={profile.name} onChange={e => setProfile(p => ({ ...p, name: e.target.value }))} required style={inputStyle} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Email Address</label>
                <input type="email" value={profile.email} onChange={e => setProfile(p => ({ ...p, email: e.target.value }))} required style={inputStyle} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Phone Number</label>
                <input value={profile.phone} onChange={e => setProfile(p => ({ ...p, phone: e.target.value }))} style={inputStyle} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Role Title</label>
                <input value={profile.role} onChange={e => setProfile(p => ({ ...p, role: e.target.value }))} style={inputStyle} />
              </div>
            </div>

            <button type="submit" className="ent-primary-btn" style={{ background: '#2563eb', marginTop: 24 }}>
              <IconCheck size={14} /> Update Profile Info
            </button>
          </form>

          {/* Change Password & Security History */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Change Password Card */}
            <form onSubmit={changePassword} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 24 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)', marginBottom: 16 }}>
                Change Password
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Current Password</label>
                  <input type="password" value={passwords.current} onChange={e => setPasswords(p => ({ ...p, current: e.target.value }))} required style={inputStyle} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>New Password</label>
                  <input type="password" value={passwords.newPass} onChange={e => setPasswords(p => ({ ...p, newPass: e.target.value }))} required style={inputStyle} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Confirm New Password</label>
                  <input type="password" value={passwords.confirmPass} onChange={e => setPasswords(p => ({ ...p, confirmPass: e.target.value }))} required style={inputStyle} />
                </div>
              </div>
              <button type="submit" className="ent-secondary-btn" style={{ marginTop: 16 }}>
                Update Password
              </button>
            </form>

            {/* Login History Card */}
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 24 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)', marginBottom: 14 }}>
                Super Admin Login History
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  { time: '2026-08-03 19:59:45', ip: '192.168.1.45', device: 'Chrome on Windows 11 (HQ)' },
                  { time: '2026-08-03 14:15:22', ip: '192.168.1.45', device: 'Chrome on Windows 11 (HQ)' },
                  { time: '2026-08-02 09:30:10', ip: '192.168.1.45', device: 'Chrome on Windows 11 (HQ)' },
                ].map((item, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', background: 'var(--bg-element)', borderRadius: 8 }}>
                    <div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 600 }}>{item.device}</div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>IP: {item.ip}</div>
                    </div>
                    <span style={{ fontSize: '0.72rem', color: '#334155', fontWeight: 600 }}>{item.time}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </SuperAdminLayout>
  );
};
