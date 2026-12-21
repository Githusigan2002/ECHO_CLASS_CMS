import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Chip, Paper, Stack, Typography } from '@mui/material';
import { AcademicPortalLayout } from '../../layouts/AcademicPortalLayout';
import { SuperAdminLayout } from '../../layouts/SuperAdminLayout';
import { ThemeProvider } from '@mui/material/styles';
import { universityAdminTheme } from '../../layouts/universityAdminTheme';
import { apiClient, apiErrorMessage } from '../../services/apiClient';
import type { Portal } from './portalConfig';
type Notice = { _id: string; title: string; message: string; isRead: boolean; relatedResource?: string; createdAt: string };
export function NotificationInbox({ portal }: { portal: Portal | 'super-admin' }) {
  const navigate = useNavigate();
  const [rows, setRows] = useState<Notice[]>([]), [page, setPage] = useState(1), [pages, setPages] = useState(1), [revision, setRevision] = useState(0);
  const [error, setError] = useState(''), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [unreadOnly, setUnreadOnly] = useState(false);
  const [delivery, setDelivery] = useState<{ pending: number; failed: number; delivered: number } | null>(null);
  useEffect(() => {
    let active = true;
    apiClient.get('/data/notifications', { params: { page, limit: 20, ...(unreadOnly ? { isRead: false } : {}) } }).then(result => { if (active) { setRows(result.data.data); setPages(Math.max(1, result.data.pagination.pages)); setError(''); } }).catch(caught => { if (active) setError(apiErrorMessage(caught)); }).finally(() => { if (active) setLoading(false); });
    if (portal === 'admin' || portal === 'super-admin') apiClient.get('/communications/delivery').then(result => { if (active) setDelivery(result.data.data); }).catch(() => { if (active) setDelivery(null); });
    return () => { active = false; };
  }, [page, revision, unreadOnly, portal]);
  const refresh = () => { setLoading(true); setRevision(value => value + 1); window.dispatchEvent(new Event('notifications-changed')); };
  const action = async (work: () => Promise<unknown>) => { setBusy(true); setError(''); try { await work(); refresh(); } catch (caught) { setError(apiErrorMessage(caught)); } finally { setBusy(false); } };
  const content = <Box sx={{ p: { xs: 2, md: 3 }, minWidth: 0 }}><Stack spacing={2}>
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', gap: 1 }}><Box><Typography variant="h4" component="h1">Notifications</Typography><Typography color="text.secondary">Updates intended for your account. Access is checked again when you open an item.</Typography></Box><Button disabled={loading || busy} onClick={refresh}>Refresh notifications</Button></Stack>
    {error && <Alert severity="error">{error}</Alert>}
    <Button sx={{ alignSelf: 'flex-start' }} aria-pressed={unreadOnly} disabled={busy} onClick={() => { setLoading(true); setUnreadOnly(value => !value); setPage(1); }}>{unreadOnly ? 'Show all notifications' : 'Show unread only'}</Button>
    {delivery && <Paper variant="outlined" sx={{ p: 2 }}><Typography>Delivery: {delivery.pending} pending · {delivery.failed} awaiting retry · {delivery.delivered} delivered jobs</Typography>{delivery.failed > 0 && <Button disabled={busy} onClick={() => void action(() => apiClient.post('/communications/delivery/retry', {}))}>Retry failed deliveries</Button>}</Paper>}
    {loading ? <Typography role="status">Loading notifications…</Typography> : !error && (rows.length ? rows.map(row => <Paper key={row._id} variant="outlined" component="article" sx={{ p: 2, overflowWrap: 'anywhere' }}><Stack spacing={1}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}><Typography component="h2" variant="h6">{row.title}</Typography>{!row.isRead && <Chip size="small" label="Unread" color="primary" />}</Stack><Typography>{row.message}</Typography><Typography variant="body2" color="text.secondary">{new Date(row.createdAt).toLocaleString()}</Typography>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>{row.relatedResource && <Button disabled={busy} onClick={() => void action(async () => { const destination = await apiClient.get(`/communications/notifications/${row._id}/destination`); await apiClient.patch(`/data/notifications/${row._id}`, { isRead: true }); navigate(destination.data.data.path); })}>Open item</Button>}<Button disabled={busy} onClick={() => void action(() => apiClient.patch(`/data/notifications/${row._id}`, { isRead: !row.isRead }))}>{row.isRead ? 'Mark unread' : 'Mark read'}</Button></Stack>
    </Stack></Paper>) : <Typography>No notifications to show.</Typography>)}
    <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}><Button disabled={loading || busy || page <= 1} onClick={() => { setLoading(true); setPage(value => value - 1); }}>Previous</Button><Typography>Page {page} of {pages}</Typography><Button disabled={loading || busy || page >= pages} onClick={() => { setLoading(true); setPage(value => value + 1); }}>Next</Button></Stack>
  </Stack></Box>;
  return portal === 'super-admin' ? <ThemeProvider theme={universityAdminTheme}><SuperAdminLayout title="Notifications">{content}</SuperAdminLayout></ThemeProvider> : <AcademicPortalLayout portal={portal} title="Notifications">{content}</AcademicPortalLayout>;
}
