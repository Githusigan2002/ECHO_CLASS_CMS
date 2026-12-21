import { useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, Dialog, DialogContent, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { AcademicPortalLayout } from '../../layouts/AcademicPortalLayout';
import { apiClient, apiErrorMessage } from '../../services/apiClient';
import { PrivateAttachments, PrivateFilePicker } from '../../components/PrivateFiles';
type CaseRecord = { _id: string; subject: string; category: string; description: string; incidentDate?: string; status: string; version?: number; fileIds?: string[]; legacyFileCount?: number; adminNotes?: string; internalNotes?: Array<{ message: string; occurredAt: string }>; studentUpdates?: Array<{ message: string; occurredAt: string }>; caseHistory?: Array<{ action: string; status: string; occurredAt: string }> };
type Draft = { category: string; subject: string; description: string; incidentDate: string; fileIds: string[]; isConfidential: boolean };
const empty = (): Draft => ({ category: 'other', subject: '', description: '', incidentDate: '', fileIds: [], isConfidential: true });
export function CaseWorkspace({ portal }: { portal: 'admin' | 'student' }) {
  const [rows, setRows] = useState<CaseRecord[]>([]), [page, setPage] = useState(1), [pages, setPages] = useState(1), [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<CaseRecord | null>(null), [error, setError] = useState(''), [loadError, setLoadError] = useState(''), [success, setSuccess] = useState(''), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState(false), [draft, setDraft] = useState<Draft>(empty), [message, setMessage] = useState(''), [nextStatus, setNextStatus] = useState('under_review'), [handler, setHandler] = useState('');
  const [handlers, setHandlers] = useState<Array<{ _id: string; firstName: string; lastName: string }>>([]);
  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden) setRevision(value => value + 1); }, 15000);
    return () => clearInterval(timer);
  }, []);
  const selectedId = selected?._id;
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const result = await apiClient.get('/data/harassment-reports', { params: { page, limit: 20 } });
        const detail = selectedId ? await apiClient.get(`/data/harassment-reports/${selectedId}`) : null;
        const granted = portal === 'admin' ? await apiClient.get('/cases/handlers') : null;
        if (active) { setRows(result.data.data); setPages(Math.max(1, result.data.pagination.pages)); if (detail && !editing) setSelected(detail.data.data); if (granted) setHandlers(granted.data.data); setLoadError(''); }
      } catch (caught) { if (active) { setRows([]); setSelected(null); setHandlers([]); setEditing(false); setLoadError(apiErrorMessage(caught)); } }
      finally { if (active) setLoading(false); }
    };
    void load(); return () => { active = false; };
  }, [page, portal, revision, selectedId, editing]);
  const refresh = () => { setLoading(true); setRevision(value => value + 1); };
  const run = async (work: () => Promise<unknown>, notice: string) => {
    setBusy(true); setError(''); setSuccess('');
    try { await work(); setSuccess(notice); refresh(); }
    catch (caught) { setError(apiErrorMessage(caught)); setSelected(null); setRows([]); setHandlers([]); setEditing(false); refresh(); }
    finally { setBusy(false); }
  };
  const action = (name: string, body: Record<string, unknown>) => run(async () => { if (!selected) return; const result = await apiClient.post(`/cases/${selected._id}/actions`, { action: name, expectedVersion: selected.version || 0, ...body }); setSelected(result.data.data); setNextStatus(result.data.data.status === 'submitted' ? 'under_review' : 'resolved'); setMessage(''); }, 'Case update saved.');
  const editable = portal === 'student' && (!selected || selected.status === 'submitted');
  return <AcademicPortalLayout portal={portal} title="Welfare reports"><Box sx={{ p: { xs: 2, md: 3 }, minWidth: 0, overflowWrap: 'anywhere' }}><Stack spacing={2}>
    <Typography component="h1" variant="h4">Welfare reports</Typography><Typography>{portal === 'student' ? 'Report a concern privately and review your own case updates. Reporting remains available when you have no current class.' : 'Only explicitly granted university handlers may access these reports and their private evidence.'}</Typography>
    <Alert severity="info">Reports and evidence are retained. Internal handler notes are separate from updates shared with the reporting student.</Alert>
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}><Button disabled={busy || loading || uploading} onClick={refresh}>Refresh reports</Button>{portal === 'student' && <Button disabled={busy || uploading} onClick={() => { setSelected(null); setDraft(empty()); setEditing(true); }}>Report a concern</Button>}</Stack>
    {error && <Alert severity="error">{error}</Alert>}{loadError && <Alert severity="error">{loadError}</Alert>}{success && <Alert severity="success">{success}</Alert>}
    {loading ? <Typography role="status">Loading reports…</Typography> : rows.length === 0 ? <Typography>No reports to show.</Typography> : rows.map(row => <Paper variant="outlined" key={row._id} sx={{ p: 2 }}><Typography component="h2" variant="h6">{row.subject}</Typography><Chip label={row.status.replace('_', ' ')} size="small" /><Button disabled={busy || uploading} onClick={() => { setSelected(row); setEditing(false); setMessage(''); setNextStatus(row.status === 'submitted' ? 'under_review' : 'resolved'); }}>Open report</Button></Paper>)}
    <Stack direction="row" sx={{ justifyContent: 'space-between' }}><Button disabled={loading || busy || page <= 1} onClick={() => { setLoading(true); setPage(page - 1); }}>Previous reports</Button><Typography>Page {page} of {pages}</Typography><Button disabled={loading || busy || page >= pages} onClick={() => { setLoading(true); setPage(page + 1); }}>Next reports</Button></Stack>
    {editing && editable && <Dialog open fullWidth maxWidth="md" aria-label="Private report editor" onClose={() => { if (!busy && !uploading) setEditing(false); }}><DialogContent><Paper component="form" variant="outlined" sx={{ p: 2 }} onSubmit={event => { event.preventDefault(); void run(async () => { const body = { ...draft, ...(draft.incidentDate ? { incidentDate: draft.incidentDate } : { incidentDate: undefined }) }; const result = selected ? await apiClient.patch(`/data/harassment-reports/${selected._id}`, { ...body, expectedVersion: selected.version || 0 }) : await apiClient.post('/data/harassment-reports', body); setSelected(result.data.data); setEditing(false); setDraft(empty()); }, 'Your private report was saved.'); }}><Stack spacing={2}>
      <Typography component="h2" variant="h6">{selected ? 'Edit your submitted report' : 'New private concern'}</Typography>
      <TextField select label="Category" value={draft.category} disabled={busy || uploading} onChange={event => setDraft({ ...draft, category: event.target.value })}>{['verbal', 'physical', 'sexual', 'bullying', 'discrimination', 'online', 'other'].map(category => <MenuItem key={category} value={category}>{category}</MenuItem>)}</TextField>
      <TextField required label="Subject" value={draft.subject} disabled={busy} slotProps={{ htmlInput: { maxLength: 300 } }} onChange={event => setDraft({ ...draft, subject: event.target.value })} />
      <TextField required multiline minRows={4} label="Describe your concern" value={draft.description} disabled={busy} slotProps={{ htmlInput: { maxLength: 20000 } }} onChange={event => setDraft({ ...draft, description: event.target.value })} />
      <TextField label="Incident date (optional)" type="date" value={draft.incidentDate} disabled={busy} slotProps={{ inputLabel: { shrink: true } }} onChange={event => setDraft({ ...draft, incidentDate: event.target.value })} />
      <PrivateFilePicker target={{ resource: 'harassment-reports', ...(selected ? { recordId: selected._id } : {}) }} value={draft.fileIds} onChange={fileIds => setDraft(current => ({ ...current, fileIds }))} disabled={busy} onBusyChange={setUploading} />
      <Stack direction="row"><Button disabled={busy || uploading} onClick={() => setEditing(false)}>Cancel</Button><Button type="submit" variant="contained" disabled={busy || uploading}>Save private report</Button></Stack>
    </Stack></Paper></DialogContent></Dialog>}
    {selected && !editing && <Paper variant="outlined" sx={{ p: 2 }}><Stack spacing={2}><Typography component="h2" variant="h6">{selected.subject}</Typography><Typography>Status: {selected.status.replace('_', ' ')}</Typography><Typography sx={{ whiteSpace: 'pre-wrap' }}>{selected.description}</Typography><PrivateAttachments ids={selected.fileIds} legacyCount={selected.legacyFileCount} />
      <Typography component="h3" variant="h6">Updates shared with the student</Typography>{selected.studentUpdates?.length ? selected.studentUpdates.map((entry, index) => <Box key={index}><Typography sx={{ whiteSpace: 'pre-wrap' }}>{entry.message}</Typography><Typography variant="body2">{new Date(entry.occurredAt).toLocaleString()}</Typography></Box>) : <Typography>No student-visible updates yet.</Typography>}
      {portal === 'student' && selected.status === 'submitted' && <Button disabled={busy} onClick={() => { setDraft({ category: selected.category, subject: selected.subject, description: selected.description, incidentDate: selected.incidentDate?.slice(0, 10) || '', fileIds: selected.fileIds || [], isConfidential: true }); setEditing(true); }}>Edit submitted report</Button>}
      {portal === 'admin' && <><Typography component="h3" variant="h6">Internal handler notes</Typography>{selected.adminNotes && <Typography sx={{ whiteSpace: 'pre-wrap' }}>{selected.adminNotes}</Typography>}{selected.internalNotes?.map((entry, index) => <Typography key={index} sx={{ whiteSpace: 'pre-wrap' }}>{entry.message}</Typography>)}
        {!['resolved', 'rejected'].includes(selected.status) && <><TextField select label="Next case status" value={nextStatus} disabled={busy} onChange={event => setNextStatus(event.target.value)}>{(selected.status === 'submitted' ? ['under_review', 'rejected'] : ['resolved', 'rejected']).map(status => <MenuItem key={status} value={status}>{status.replace('_', ' ')}</MenuItem>)}</TextField><Button disabled={busy} onClick={() => void action('transition', { status: nextStatus })}>Save case status</Button>
          <TextField multiline minRows={3} label="Update text" value={message} disabled={busy} slotProps={{ htmlInput: { maxLength: 4000 } }} onChange={event => setMessage(event.target.value)} /><Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}><Button disabled={busy || !message.trim()} onClick={() => void action('internal-note', { message })}>Save internal note</Button><Button disabled={busy || !message.trim()} onClick={() => void action('student-update', { message })}>Share update with student</Button></Stack>
          <TextField select label="Escalate to granted handler" value={handler} disabled={busy} onChange={event => setHandler(event.target.value)}><MenuItem value="">Choose a handler</MenuItem>{handlers.map(person => <MenuItem key={person._id} value={person._id}>{person.firstName} {person.lastName}</MenuItem>)}</TextField><Button disabled={busy || !handler} onClick={() => void action('escalate', { handlerUserId: handler })}>Escalate case</Button></>}
        <Typography component="h3" variant="h6">Internal case history</Typography>{selected.caseHistory?.map((entry, index) => <Typography key={index}>{entry.action} · {entry.status.replace('_', ' ')} · {new Date(entry.occurredAt).toLocaleString()}</Typography>)}
      </>}
      <Button disabled={busy || uploading} onClick={() => setSelected(null)}>Close report</Button>
    </Stack></Paper>}
  </Stack></Box></AcademicPortalLayout>;
}
