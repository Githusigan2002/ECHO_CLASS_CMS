import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Button, TextField } from '@mui/material';
import { AcademicPortalLayout } from '../../layouts/AcademicPortalLayout';
import { AccountSecurity } from '../../components/auth/AccountSecurity';
import { authService } from '../../services/authService';
import { apiErrorMessage } from '../../services/apiClient';
import { portalService, type PortalOptions } from '../../services/portalService';
import { recordId, type Portal } from './portalConfig';
import { recordLabel } from './portalUtils';

export function AcademicAccountPage({ portal, settings = false }: { portal: Portal; settings?: boolean }) {
  const [account, setAccount] = useState<{ user: Record<string, unknown>; profile?: Record<string, unknown> } | null>(null);
  const [options, setOptions] = useState<PortalOptions>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  useEffect(() => {
    let active = true;
    authService.currentUser().then(value => { if (active) { setAccount(value); setError(''); } }).catch(err => { if (active) setError(apiErrorMessage(err)); }).finally(() => { if (active) setLoading(false); });
    portalService.options().then(value => { if (active) setOptions(value); }).catch(() => { /* Academic IDs remain visible when optional labels cannot load. */ });
    return () => { active = false; };
  }, [revision]);
  const changePassword = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setSuccess('');
    if (passwords.next !== passwords.confirm) { setError('The new passwords do not match.'); return; }
    setBusy(true);
    try { const result = await authService.changePassword(passwords.current, passwords.next); setSuccess(result.message || 'Password updated.'); setPasswords({ current: '', next: '', confirm: '' }); } catch (err) { setError(apiErrorMessage(err)); } finally { setBusy(false); }
  };
  const title = settings ? 'Account settings' : 'My profile';
  const profile = account?.profile;
  const fields = [['Full name', account?.user.name], ['Email', account?.user.email], ['Username', account?.user.username], ['Phone', account?.user.phone], ['Address', account?.user.address], ['Role', account?.user.role], ...Object.entries({ studentId: 'Student ID', registrationNo: 'Registration number', status: 'Profile status', lecturerId: 'Lecturer ID', designation: 'Designation', qualifications: 'Qualifications', office: 'Office', specialization: 'Specialization' }).filter(([key]) => profile?.[key]).map(([key, label]) => [label, profile?.[key]]), ...Object.entries({ departmentId: ['Department', 'departments'], courseId: ['Programme', 'programmes'], classId: ['Class', 'classes'], batchId: ['Batch', 'batches'] }).filter(([key]) => profile?.[key]).map(([key, [label, resource]]) => [label, recordLabel(options[resource]?.find(r => r._id === recordId(profile?.[key])) || profile?.[key])])];
  return <AcademicPortalLayout portal={portal} title={title}><div className="platform-page"><div className="platform-heading"><div><h1>{title}</h1><p>{settings ? 'Manage your password, security, and two-factor authentication.' : 'Your account and academic profile as saved by your university.'}</p></div><button disabled={loading} onClick={() => { setLoading(true); setRevision(r => r + 1); }}>Refresh</button></div>{error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}{success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}{loading ? <p role="status">Loading your account…</p> : account && <div className="platform-columns"><section className="platform-card"><h2>Account details</h2><dl className="academic-details">{fields.map(([label, value]) => <div key={String(label)}><dt>{String(label)}</dt><dd>{recordLabel(value)}</dd></div>)}</dl><p>Your university administrator manages profile and enrollment changes.</p></section><section className="platform-card"><h2>Change password</h2><p>Use at least eight characters for your new password.</p><form onSubmit={changePassword}><fieldset disabled={busy} style={{ border: 0, margin: 0, padding: 0, display: 'grid', gap: 18 }}><TextField fullWidth required type="password" label="Current password" autoComplete="current-password" value={passwords.current} onChange={e => setPasswords(p => ({ ...p, current: e.target.value }))} /><TextField fullWidth required type="password" label="New password" autoComplete="new-password" slotProps={{ htmlInput: { minLength: 8 } }} value={passwords.next} onChange={e => setPasswords(p => ({ ...p, next: e.target.value }))} /><TextField fullWidth required type="password" label="Confirm new password" autoComplete="new-password" value={passwords.confirm} onChange={e => setPasswords(p => ({ ...p, confirm: e.target.value }))} /><Button type="submit" variant="contained" disabled={busy}>{busy ? 'Updating…' : 'Update password'}</Button></fieldset></form></section></div>}{settings && <AccountSecurity />}</div></AcademicPortalLayout>;
}
