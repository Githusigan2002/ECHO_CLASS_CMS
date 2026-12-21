import { useEffect, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Paper, Stack, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { authService, getSession, roleHome } from '../services/authService';
import { apiClient } from '../services/apiClient';

interface ServiceStatus { maintenance: boolean; database: string; message: string }
export function MaintenancePage() {
  const navigate = useNavigate();
  const session = getSession();
  const [status, setStatus] = useState<ServiceStatus | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    apiClient.get<ServiceStatus>('/status', { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) { setStatus(data); setError(''); setLoading(false); }
    }).catch(() => {
      if (!controller.signal.aborted) { setStatus(null); setError('Current service status could not be verified. Please try again.'); setLoading(false); }
    });
    return () => controller.abort();
  }, [revision]);
  const logout = async () => {
    if (!session) { navigate('/login'); return; }
    setSigningOut(true); setError('');
    try { await authService.logout(); navigate('/login', { replace: true }); }
    catch { setError('Sign-out could not be confirmed. Please retry when the service is available.'); }
    finally { setSigningOut(false); }
  };
  return <Box component="main" sx={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', p: { xs: 2, sm: 4 }, bgcolor: 'background.default' }}>
    <Paper sx={{ p: { xs: 3, sm: 5 }, maxWidth: 560, width: '100%' }}>
      <Typography variant="h4" component="h1" gutterBottom>Service status</Typography>
      {loading ? <Stack direction="row" spacing={2} role="status"><CircularProgress size={22} /><span>Checking service status…</span></Stack> : <>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Typography component="p" sx={{ mb: 3, overflowWrap: 'anywhere' }}>{status?.message || 'The latest status is unavailable.'}</Typography>
        <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, mb: 3 }}>
          <dt>Platform API</dt><dd>{status ? status.maintenance ? 'Maintenance' : 'Available' : 'Unverified'}</dd>
          <dt>Database</dt><dd>{status?.database === 'connected' ? 'Connected' : 'Unverified'}</dd>
        </Box>
      </>}
      <Stack spacing={2}>
        <Button variant="contained" disabled={loading} onClick={() => { setLoading(true); setRevision(value => value + 1); }}>Check again</Button>
        {status?.maintenance === false && <Button variant="outlined" onClick={() => navigate(session ? roleHome[session.role] : '/login')}>{session ? 'Return to your portal' : 'Sign in'}</Button>}
        {status?.maintenance !== false && <Button disabled={signingOut} onClick={logout}>{signingOut ? 'Signing out…' : session ? 'Sign out and return to login' : 'Return to login'}</Button>}
        {session?.role === 'super_admin' && status?.maintenance !== false && <Button onClick={() => navigate('/super-admin/settings')}>Open maintenance settings</Button>}
      </Stack>
    </Paper>
  </Box>;
}
