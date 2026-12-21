import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';
import { SuperAdminLayout } from '../../../layouts/SuperAdminLayout';
import { authService } from '../../../services/authService';
import { apiErrorMessage } from '../../../services/apiClient';

interface AccountUser {
  name: string;
  email: string;
  username?: string;
  phone?: string;
  address?: string;
  role: string;
}

export function PlatformAccountPage() {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [revision, setRevision] = useState(0);
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  useEffect(() => {
    let active = true;
    authService.currentUser().then(account => {
      if (!account.user) throw new Error('Your account details could not be loaded.');
      if (active) { setUser(account.user); setLoadError(''); }
    }).catch(caught => { if (active) setLoadError(apiErrorMessage(caught)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision]);
  const savePassword = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setSuccess('');
    if (passwords.next !== passwords.confirm) { setError('The new passwords do not match.'); return; }
    if (passwords.next.length < 8) { setError('Use at least eight characters for your new password.'); return; }
    setSaving(true);
    try {
      const result = await authService.changePassword(passwords.current, passwords.next);
      setSuccess(result.message || 'Your password has been updated.');
      setPasswords({ current: '', next: '', confirm: '' });
      setShowCurrent(false); setShowNext(false);
    } catch (caught) { setError(apiErrorMessage(caught)); } finally { setSaving(false); }
  };
  const initials = user?.name.split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase();
  return <SuperAdminLayout title="My profile"><div className="platform-page">
    <div className="platform-heading"><div><div className="platform-eyebrow">ECHO CLASS / PLATFORM OPERATIONS</div><h1>My profile</h1><p>Review your platform account and manage your sign-in credentials.</p></div><div className="platform-actions"><button disabled={loading} onClick={() => { setLoading(true); setRevision(value => value + 1); }}><RefreshCw size={14} /> Refresh</button></div></div>
    {loadError && <div className="platform-error" role="alert">{loadError}</div>}
    {loading ? <section className="platform-card platform-empty" role="status">Loading your account…</section> : !loadError && user && <div className="platform-columns">
      <section className="platform-card"><div className="sa-profile-header"><div className="sa-profile-avatar" aria-hidden="true">{initials}</div><div><h2>{user.name}</h2><p>{user.email}</p><span className="platform-badge platform-pending">{user.role.replaceAll('_', ' ')}</span></div></div><dl className="sa-account-details">{[['Full name', user.name], ['Email address', user.email], ['Username', user.username], ['Phone number', user.phone], ['Address', user.address], ['Account role', user.role.replaceAll('_', ' ')]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || 'Not provided'}</dd></div>)}</dl><Link className="sa-security-link" to="/super-admin/settings"><ShieldCheck size={16} />Manage two-factor authentication<ArrowRight size={14} /></Link></section>
      <section className="platform-card"><h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><KeyRound size={18} color="var(--brand-primary)" />Change password</h2><p>Use at least eight characters for your new password.</p>
        {error && <div className="platform-error" role="alert">{error}</div>}{success && <div className="platform-success" role="status">{success}</div>}
        <form className="sa-password-form platform-form" onSubmit={savePassword}><fieldset disabled={saving}>
          <label htmlFor="sa-current-password">Current password<div className="sa-password-field"><input id="sa-current-password" type={showCurrent ? 'text' : 'password'} autoComplete="current-password" required value={passwords.current} onChange={event => setPasswords(value => ({ ...value, current: event.target.value }))} /><button type="button" aria-label={showCurrent ? 'Hide current password' : 'Show current password'} aria-pressed={showCurrent} onClick={() => setShowCurrent(value => !value)}>{showCurrent ? 'Hide' : 'Show'}</button></div></label>
          <label htmlFor="sa-new-password">New password<div className="sa-password-field"><input id="sa-new-password" type={showNext ? 'text' : 'password'} autoComplete="new-password" minLength={8} required value={passwords.next} onChange={event => setPasswords(value => ({ ...value, next: event.target.value }))} /><button type="button" aria-label={showNext ? 'Hide new password' : 'Show new password'} aria-pressed={showNext} onClick={() => setShowNext(value => !value)}>{showNext ? 'Hide' : 'Show'}</button></div></label>
          <label htmlFor="sa-confirm-password">Confirm new password<input id="sa-confirm-password" type="password" autoComplete="new-password" required value={passwords.confirm} onChange={event => setPasswords(value => ({ ...value, confirm: event.target.value }))} /></label>
          <div className="platform-actions"><button type="submit" className="platform-primary" disabled={saving}>{saving ? 'Updating password…' : 'Update password'}</button></div>
        </fieldset></form>
      </section>
    </div>}
  </div></SuperAdminLayout>;
}
