import { useEffect, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material';
import { ShieldCheck } from 'lucide-react';
import { authService, type TwoFactorSetupResponse, type TwoFactorStatusResponse } from '../../services/authService';
import { apiErrorMessage } from '../../services/apiClient';

export function AccountSecurity() {
  const [status, setStatus] = useState<TwoFactorStatusResponse['data'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [dialog, setDialog] = useState<'setup' | 'disable' | 'regenerate' | 'codes' | null>(null);
  const [setup, setSetup] = useState<TwoFactorSetupResponse['data'] | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [codes, setCodes] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    authService.get2FAStatus().then(response => {
      if (!response.success) throw new Error('Security status could not be loaded.');
      if (active) { setStatus(response.data); setError(''); }
    }).catch(caught => { if (active) setError(apiErrorMessage(caught)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision]);

  const close = () => {
    if (busy) return;
    setDialog(null); setSetup(null); setPassword(''); setCode(''); setCodes([]); setError('');
  };
  const open = (next: 'disable' | 'regenerate') => {
    setPassword(''); setCode(''); setError(''); setSuccess(''); setDialog(next);
  };
  const act = async (action: () => Promise<void>) => {
    setBusy(true); setError(''); setSuccess('');
    try { await action(); } catch (caught) { setError(apiErrorMessage(caught)); } finally { setBusy(false); }
  };
  const startSetup = () => act(async () => {
    const response = await authService.setup2FA();
    if (!response.success) throw new Error('Setup could not be started.');
    setSetup(response.data); setCode(''); setDialog('setup');
  });
  const confirm = () => act(async () => {
    if (dialog === 'setup') {
      const response = await authService.enable2FA(code);
      if (!response.success) throw new Error(response.message);
      setStatus({ twoFactorEnabled: true, remainingRecoveryCodes: response.data.recoveryCodes.length });
      setCodes(response.data.recoveryCodes); setSetup(null); setCode(''); setDialog('codes'); setSuccess(response.message);
    } else if (dialog === 'disable') {
      const response = await authService.disable2FA({ password: password || undefined, code: code || undefined });
      if (!response.success) throw new Error(response.message);
      setStatus({ twoFactorEnabled: false, remainingRecoveryCodes: 0 });
      setDialog(null); setPassword(''); setCode(''); setSuccess(response.message);
    } else if (dialog === 'regenerate') {
      const response = await authService.regenerateRecoveryCodes(password);
      if (!response.success) throw new Error(response.message);
      setStatus({ twoFactorEnabled: true, remainingRecoveryCodes: response.data.recoveryCodes.length });
      setCodes(response.data.recoveryCodes); setPassword(''); setDialog('codes'); setSuccess(response.message);
    }
  });
  const download = () => {
    const url = URL.createObjectURL(new Blob(['ECHO CLASS recovery codes\nKeep these codes private. Each code can be used once.\n\n', codes.join('\n')], { type: 'text/plain' }));
    const link = document.createElement('a'); link.href = url; link.download = 'echo-class-recovery-codes.txt'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const codeField = <TextField label="Authenticator code" fullWidth value={code} autoComplete="one-time-code" onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 6, pattern: '[0-9]{6}' } }} />;

  return <section className="platform-card" style={{ marginTop: 24 }} aria-labelledby="account-security-title">
    <h2 id="account-security-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><ShieldCheck size={20} />Security &amp; 2FA</h2>
    <p>Protect your account with a verification code from an authenticator app when you sign in.</p>
    {error && !dialog && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
    {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}
    {loading ? <p role="status">Loading security settings…</p> : !status ? <Button onClick={() => { setLoading(true); setRevision(value => value + 1); }}>Retry</Button> : <Stack spacing={2}>
      <Alert severity={status.twoFactorEnabled ? 'success' : 'info'}>Two-factor authentication is {status.twoFactorEnabled ? 'enabled' : 'disabled'}.</Alert>
      {status.twoFactorEnabled ? <><p>{status.remainingRecoveryCodes} single-use recovery codes remaining.</p><Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap' }}><Button variant="outlined" disabled={busy} onClick={() => open('regenerate')}>Regenerate recovery codes</Button><Button color="error" variant="outlined" disabled={busy} onClick={() => open('disable')}>Disable 2FA</Button></Stack></> : <Button variant="contained" disabled={busy} onClick={() => void startSetup()} sx={{ alignSelf: 'flex-start' }}>{busy ? 'Starting setup…' : 'Enable 2FA'}</Button>}
    </Stack>}
    <Dialog open={dialog !== null} onClose={dialog === 'codes' ? undefined : close} fullWidth maxWidth="sm" aria-labelledby="security-dialog-title">
      <DialogTitle id="security-dialog-title">{dialog === 'setup' ? 'Set up two-factor authentication' : dialog === 'disable' ? 'Disable two-factor authentication' : dialog === 'regenerate' ? 'Regenerate recovery codes' : 'Save your recovery codes'}</DialogTitle>
      <Box component="form" onSubmit={event => { event.preventDefault(); void confirm(); }}>
        <DialogContent><Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          {dialog === 'setup' && setup && <><p>Scan this QR code with Google Authenticator, Microsoft Authenticator, or another authenticator app. Enter its six-digit code to finish setup within 10 minutes.</p><Box component="img" src={setup.qrCode} alt="QR code for authenticator setup" sx={{ width: 240, maxWidth: '100%', alignSelf: 'center' }} /><TextField label="Manual setup key" value={setup.secret} fullWidth slotProps={{ input: { readOnly: true } }} />{codeField}</>}
          {dialog === 'disable' && <><p>Confirm with your account password or a current authenticator code.</p><TextField label="Current password" type="password" autoComplete="current-password" fullWidth value={password} onChange={event => setPassword(event.target.value)} /><span>Or use your authenticator</span>{codeField}</>}
          {dialog === 'regenerate' && <><Alert severity="warning">Generating new codes invalidates all previous recovery codes.</Alert><TextField required label="Current password" type="password" autoComplete="current-password" fullWidth value={password} onChange={event => setPassword(event.target.value)} /></>}
          {dialog === 'codes' && <><Alert severity="warning">Save these codes somewhere private before closing. Each code works once if you lose access to your authenticator.</Alert><Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>{codes.map(value => <Box component="code" key={value} sx={{ textAlign: 'center', py: 1 }}>{value}</Box>)}</Box><Button onClick={download}>Download recovery codes</Button></>}
        </Stack></DialogContent>
        <DialogActions>{dialog === 'codes' ? <Button onClick={close}>I have saved my recovery codes</Button> : <><Button disabled={busy} onClick={close}>Cancel</Button><Button type="submit" variant="contained" disabled={busy || (dialog === 'setup' ? code.length !== 6 : dialog === 'disable' ? !password && code.length !== 6 : !password)}>{busy ? 'Saving…' : dialog === 'setup' ? 'Verify and enable' : dialog === 'disable' ? 'Disable 2FA' : 'Generate new codes'}</Button></>}</DialogActions>
      </Box>
    </Dialog>
  </section>;
}
