import React, { useEffect, useState } from 'react';
import { AdminLayout } from '../../layouts/AdminLayout';
import { LecturerLayout } from '../../layouts/LecturerLayout';
import { StudentLayout } from '../../layouts/StudentLayout';
import { SuperAdminLayout } from '../../layouts/SuperAdminLayout';
import { apiErrorMessage } from '../../services/apiClient';
import { authService } from '../../services/authService';
import { renderBadge } from './resourceConfigs';

interface Account { user?: { name?: string; email?: string; role?: string; status?: string }; profile?: { studentId?: string; lecturerId?: string } }

type Portal = 'admin' | 'lecturer' | 'student' | 'super_admin';

export const ConnectedAccountPage: React.FC<{ portal: Portal }> = ({ portal }) => {
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    void authService
      .currentUser()
      .then((val) => setAccount(val))
      .catch((caught) => setError(apiErrorMessage(caught)));
  }, []);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    if (passwords.newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }

    setChanging(true);
    setError('');
    setSuccess('');
    try {
      const res = await authService.changePassword(passwords.currentPassword, passwords.newPassword);
      setSuccess(res.message || 'Password updated successfully.');
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (caught) {
      setError(apiErrorMessage(caught));
    } finally {
      setChanging(false);
    }
  };

  const user = account?.user;
  const initials = (user?.name || 'US')
    .split(' ')
    .map((n: string) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const content = (
    <div className="ent-page">
      {/* Header */}
      <div className="ent-page-header">
        <div>
          <div className="ent-breadcrumb">
            <span>{portal === 'super_admin' ? 'Platform' : portal === 'lecturer' ? 'Lecturer' : portal === 'student' ? 'Student' : 'University'}</span>
            <span className="ent-breadcrumb-sep">›</span>
            <span>Account Settings</span>
          </div>
          <div className="ent-page-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            
            My Profile & Security Settings
          </div>
          <div className="ent-page-subtitle">
            Manage your personal profile details, account credentials, and security password
          </div>
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <div style={{ padding: '12px 18px', background: '#ffeef2', border: '1px solid #fecdd3', borderRadius: 12, color: '#334155', marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            
            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{error}</span>
          </div>
          <button onClick={() => setError('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#334155', fontWeight: 700 }}></button>
        </div>
      )}

      {success && (
        <div style={{ padding: '12px 18px', background: '#e6f9f6', border: '1px solid #a7f3d0', borderRadius: 12, color: '#334155', marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            
            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{success}</span>
          </div>
          <button onClick={() => setSuccess('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#334155', fontWeight: 700 }}></button>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 24 }}>
        {/* Profile Card */}
        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: 20,
            padding: 28,
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 24 }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #5b4ef5, #7c3aed)',
                color: '#334155',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'Outfit',
                fontWeight: 800,
                fontSize: '1.4rem',
                boxShadow: '0 8px 20px rgba(91, 78, 245, 0.3)',
                flexShrink: 0,
              }}
            >
              {initials}
            </div>
            <div>
              <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.25rem', color: 'var(--text-primary)' }}>
                {user?.name || 'Loading…'}
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{user?.email}</div>
              <div style={{ marginTop: 6, display: 'flex', gap: 6 }}>
                {renderBadge(String(user?.role || 'User').replace('_', ' '), 'info')}
                {renderBadge(String(user?.status || 'Active'), 'active')}
              </div>
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Full Name:</span>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{user?.name || '—'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Email Address:</span>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{user?.email || '—'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
              <span style={{ color: 'var(--text-secondary)' }}>System Role:</span>
              <span style={{ fontWeight: 600, color: 'var(--brand-primary)', textTransform: 'capitalize' }}>
                {String(user?.role || '—').replace('_', ' ')}
              </span>
            </div>
            {account?.profile && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Profile Registration ID:</span>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'monospace' }}>
                  {account.profile.studentId ?? account.profile.lecturerId ?? '—'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Security / Password Card */}
        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: 20,
            padding: 28,
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.15rem', color: 'var(--text-primary)', marginBottom: 4 }}>
            Change Password
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 20 }}>
            Ensure your account uses a secure password with at least 8 characters
          </div>

          <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Current Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showCurrent ? 'text' : 'password'}
                  required
                  placeholder="Enter current password"
                  value={passwords.currentPassword}
                  onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))}
                  style={{
                    width: '100%',
                    padding: '10px 40px 10px 14px',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    background: 'var(--bg-element)',
                    color: 'var(--text-primary)',
                    fontSize: '0.875rem',
                    outline: 'none',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((s) => !s)}
                  style={{
                    position: 'absolute',
                    right: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: 14,
                    color: 'var(--text-muted)',
                  }}
                >
                  {showCurrent ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                New Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showNew ? 'text' : 'password'}
                  required
                  minLength={8}
                  placeholder="Minimum 8 characters"
                  value={passwords.newPassword}
                  onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))}
                  style={{
                    width: '100%',
                    padding: '10px 40px 10px 14px',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    background: 'var(--bg-element)',
                    color: 'var(--text-primary)',
                    fontSize: '0.875rem',
                    outline: 'none',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowNew((s) => !s)}
                  style={{
                    position: 'absolute',
                    right: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: 14,
                    color: 'var(--text-muted)',
                  }}
                >
                  {showNew ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                placeholder="Repeat new password"
                value={passwords.confirmPassword}
                onChange={(e) => setPasswords((p) => ({ ...p, confirmPassword: e.target.value }))}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  background: 'var(--bg-element)',
                  color: 'var(--text-primary)',
                  fontSize: '0.875rem',
                  outline: 'none',
                }}
              />
            </div>

            <button
              type="submit"
              className="ent-primary-btn"
              disabled={changing || passwords.currentPassword.length < 1 || passwords.newPassword.length < 8}
              style={{ marginTop: 8, justifyContent: 'center' }}
            >
              {changing ? 'Updating Password…' : 'Update Password'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  if (portal === 'super_admin') return <SuperAdminLayout title="My Account">{content}</SuperAdminLayout>;
  if (portal === 'lecturer') return <LecturerLayout title="My Account">{content}</LecturerLayout>;
  if (portal === 'student') return <StudentLayout title="My Account">{content}</StudentLayout>;
  return <AdminLayout title="My Account">{content}</AdminLayout>;
};
