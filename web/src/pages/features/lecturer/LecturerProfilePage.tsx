import React, { useState } from 'react';
import { LecturerLayout } from '../../../layouts/LecturerLayout';
import { lecturerPortalDataService, type LecturerProfileData } from '../../../services/lecturerPortalDataService';
import { IconCheck } from '../../../components/common/Icons';

export const LecturerProfilePage: React.FC = () => {
  const [profile, setProfile] = useState<LecturerProfileData>(() => lecturerPortalDataService.getProfile());
  const [phone, setPhone]     = useState(profile.phone);
  const [office, setOffice]   = useState(profile.officeLocation);
  const [passwords, setPasswords] = useState({ current: '', newPass: '', confirmPass: '' });
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [pwdSuccess, setPwdSuccess]   = useState(false);

  const handleSaveContact = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = { ...profile, phone, officeLocation: office };
    lecturerPortalDataService.saveProfile(updated);
    setProfile(updated);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handlePasswordChange = (e: React.FormEvent) => {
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
    <LecturerLayout title="Lecturer Profile">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Lecturer Console</span><span className="ent-breadcrumb-sep">›</span>
              <span>My Profile</span>
            </div>
            <div className="ent-page-title">Faculty Member Profile & Credentials</div>
            <div className="ent-page-subtitle">View official university academic designation, qualifications, and update contact information</div>
          </div>
        </div>

        {saveSuccess && (
          <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid #16a34a', color: '#334155', padding: '10px 16px', borderRadius: 8, marginBottom: 20, fontSize: '0.875rem', fontWeight: 600 }}>
            Faculty contact information updated successfully!
          </div>
        )}

        {pwdSuccess && (
          <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid #16a34a', color: '#334155', padding: '10px 16px', borderRadius: 8, marginBottom: 20, fontSize: '0.875rem', fontWeight: 600 }}>
            Security password updated successfully!
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
          {/* Read-Only Academic Designation Card */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 28 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24, paddingBottom: 20, borderBottom: '1px solid var(--border)' }}>
              <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'linear-gradient(135deg, #2563eb, #1d4ed8)', color: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.4rem' }}>
                {profile.avatar}
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: '1.2rem', fontFamily: 'Outfit' }}>{profile.name}</div>
                <div style={{ fontSize: '0.83rem', color: '#334155', fontWeight: 600 }}>{profile.designation}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ID: {profile.lecturerId} · {profile.university}</div>
              </div>
            </div>

            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)', marginBottom: 14 }}>
              Academic Appointment Details (Read-Only)
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Faculty & Department</div>
                <div style={{ fontWeight: 600, fontSize: '0.85rem', marginTop: 2 }}>{profile.faculty} — {profile.department}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Academic Qualifications</div>
                <div style={{ fontWeight: 600, fontSize: '0.85rem', marginTop: 2 }}>{profile.qualifications}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Assigned Subjects</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
                  {profile.assignedSubjects.map(sub => (
                    <span key={sub} className="ent-badge ent-badge-info" style={{ fontWeight: 700, alignSelf: 'flex-start' }}>{sub}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Editable Contact & Password Forms */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <form onSubmit={handleSaveContact} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 24 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)', marginBottom: 16 }}>
                Update Faculty Contact Information
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Email Address</label>
                  <input value={profile.email} disabled style={{ ...inputStyle, opacity: 0.7, cursor: 'not-allowed' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Phone Number</label>
                  <input value={phone} onChange={e => setPhone(e.target.value)} required style={inputStyle} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Faculty Office Location</label>
                  <input value={office} onChange={e => setOffice(e.target.value)} required style={inputStyle} />
                </div>
              </div>
              <button type="submit" className="ent-primary-btn" style={{ background: '#2563eb', marginTop: 18 }}>
                <IconCheck size={14} /> Save Contact Details
              </button>
            </form>

            <form onSubmit={handlePasswordChange} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 24 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)', marginBottom: 16 }}>
                Change Portal Password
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
          </div>
        </div>
      </div>
    </LecturerLayout>
  );
};
