import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Box, Button, Chip, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { AcademicPortalLayout } from '../../layouts/AcademicPortalLayout';
import { apiClient, apiErrorMessage } from '../../services/apiClient';
import type { Portal } from './portalConfig';

type Period = { _id: string; label: string; subjectName: string; opensAt: string; closesAt: string; state: string; version: number; submitted?: boolean };
type Response = { _id: string; rating: number; teachingQuality: number; communication: number; comments: string; moderation: string };
type Ratings = { rating: number; teachingQuality: number; communication: number };
function DirectoryChoice({ resource, label, value, onChange, disabled }: { resource: string; label: string; value: string; onChange: (value: string) => void; disabled: boolean }) {
  const [rows, setRows] = useState<Array<{ _id: string; name: string }>>([]), [search, setSearch] = useState(''), [page, setPage] = useState(1), [pages, setPages] = useState(1), [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    apiClient.get(`/data/options/${resource}`, { params: { search, page, limit: 20, ...(value ? { selectedId: value } : {}) } }).then(result => { if (active) { const data = result.data.data; setRows(result.data.selected && !data.some((row: { _id: string }) => row._id === value) ? [result.data.selected, ...data] : data); setPages(Math.max(1, result.data.pagination.pages)); setError(''); } }).catch(caught => { if (active) setError(apiErrorMessage(caught)); });
    return () => { active = false; };
  }, [resource, search, page, value]);
  return <Stack spacing={1}><TextField label={`Search ${label.toLowerCase()}`} value={search} disabled={disabled} onChange={event => { setSearch(event.target.value); setPage(1); }} /><TextField select label={label} required value={value} disabled={disabled} onChange={event => onChange(event.target.value)}><MenuItem value="">Choose {label.toLowerCase()}</MenuItem>{rows.map(row => <MenuItem key={row._id} value={row._id}>{row.name}</MenuItem>)}</TextField>{error && <Alert severity="error">{error}</Alert>}<Stack direction="row" sx={{ gap: 1 }}><Button disabled={disabled || page === 1} onClick={() => setPage(page - 1)}>Previous {label.toLowerCase()}</Button><Button disabled={disabled || page >= pages} onClick={() => setPage(page + 1)}>Next {label.toLowerCase()}</Button></Stack></Stack>;
}

export function FeedbackWorkspace({ portal }: { portal: Portal }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(timer); }, []);
  const [periods, setPeriods] = useState<Period[]>([]), [page, setPage] = useState(1), [pages, setPages] = useState(1), [revision, setRevision] = useState(0), [selected, setSelected] = useState<Period | null>(null);
  const [rows, setRows] = useState<Response[]>([]), [responsePage, setResponsePage] = useState(1), [responsePages, setResponsePages] = useState(1), [ratings, setRatings] = useState<Ratings | null>(null);
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState(''), [success, setSuccess] = useState('');
  const [scores, setScores] = useState({ rating: 5, teachingQuality: 5, communication: 5, comments: '' });
  const [draft, setDraft] = useState({ subjectId: '', lecturerId: '', label: '', academicYear: '', semester: 1, opensAt: '', closesAt: '' });
  useEffect(() => {
    let active = true;
    apiClient.get('/feedback/periods', { params: { page, limit: 20 } }).then(result => { if (active) { setPeriods(result.data.data); setPages(Math.max(1, result.data.pagination.pages)); setError(''); } }).catch(caught => { if (active) { setPeriods([]); setSelected(null); setRows([]); setRatings(null); setError(apiErrorMessage(caught)); } }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, revision]);
  useEffect(() => {
    let active = true;
    if (!selected || portal === 'student') return;
    const work = portal === 'admin' ? apiClient.get(`/feedback/periods/${selected._id}/moderation`, { params: { page: responsePage, limit: 20 } }).then(result => { if (active) { setRows(result.data.data); setResponsePages(Math.max(1, result.data.pagination.pages)); } }) : apiClient.get(`/feedback/periods/${selected._id}/aggregate`).then(result => { if (active) setRatings(result.data.data.ratings); });
    work.catch(caught => { if (active) { setRows([]); setRatings(null); setError(apiErrorMessage(caught)); } });
    return () => { active = false; };
  }, [selected, portal, responsePage, revision]);
  const refresh = () => { setLoading(true); setRevision(value => value + 1); };
  const run = async (work: () => Promise<unknown>, message: string) => { setBusy(true); setError(''); setSuccess(''); try { await work(); setSuccess(message); refresh(); } catch (caught) { setError(apiErrorMessage(caught)); } finally { setBusy(false); } };
  return <AcademicPortalLayout portal={portal} title="Anonymous feedback"><Box sx={{ p: { xs: 2, md: 3 }, minWidth: 0, overflowWrap: 'anywhere' }}><Stack spacing={2}>
    <Typography component="h1" variant="h4">Anonymous teaching feedback</Typography>
    <Typography>One response per eligible student and teaching period. Lecturers see a single final ratings summary only after at least five approved responses, with no comments or exact response counts.</Typography>
    <Alert severity="info">Responses have no author link or submission timestamp. Eligibility is recorded separately. Avoid names or identifying details in comments. Privileged database access, server observation or your comment text could still identify you.</Alert>
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}><Button disabled={busy || loading} onClick={refresh}>Refresh feedback</Button><Button component={Link} to={portal === 'student' ? '/student/feedback' : `/${portal}/feedback/ordinary`}>Ordinary identifiable feedback</Button></Stack>
    {error && <Alert severity="error">{error}</Alert>}{success && <Alert severity="success">{success}</Alert>}
    {portal === 'admin' && <Paper component="form" variant="outlined" sx={{ p: 2 }} onSubmit={event => { event.preventDefault(); void run(async () => { await apiClient.post('/feedback/periods', { ...draft, opensAt: new Date(draft.opensAt).toISOString(), closesAt: new Date(draft.closesAt).toISOString() }); setDraft({ subjectId: '', lecturerId: '', label: '', academicYear: '', semester: 1, opensAt: '', closesAt: '' }); }, 'Fixed feedback period created. Its dates and teaching target cannot be changed.'); }}><Stack spacing={2}>
      <Typography component="h2" variant="h6">Create a fixed feedback period</Typography>
      <DirectoryChoice resource="subjects" label="Subject" value={draft.subjectId} disabled={busy} onChange={subjectId => setDraft({ ...draft, subjectId })} />
      <DirectoryChoice resource="lecturers" label="Lecturer" value={draft.lecturerId} disabled={busy} onChange={lecturerId => setDraft({ ...draft, lecturerId })} />
      <TextField label="Teaching period label" required value={draft.label} disabled={busy} slotProps={{ htmlInput: { maxLength: 120 } }} onChange={event => setDraft({ ...draft, label: event.target.value })} />
      <TextField label="Academic year" required value={draft.academicYear} disabled={busy} helperText="Use the academic year recorded on the enrolled batch." onChange={event => setDraft({ ...draft, academicYear: event.target.value })} />
      <TextField label="Semester" required type="number" value={draft.semester} disabled={busy} slotProps={{ htmlInput: { min: 1, max: 20, step: 1 } }} onChange={event => setDraft({ ...draft, semester: Number(event.target.value) })} />
      <TextField label="Opens at" type="datetime-local" required value={draft.opensAt} disabled={busy} slotProps={{ inputLabel: { shrink: true } }} onChange={event => setDraft({ ...draft, opensAt: event.target.value })} />
      <TextField label="Closes at" type="datetime-local" required value={draft.closesAt} disabled={busy} slotProps={{ inputLabel: { shrink: true } }} onChange={event => setDraft({ ...draft, closesAt: event.target.value })} />
      <Button type="submit" variant="contained" disabled={busy}>Create feedback period</Button>
    </Stack></Paper>}
    {loading ? <Typography role="status">Loading feedback periods…</Typography> : periods.length === 0 ? <Typography>No feedback periods are available.</Typography> : periods.map(period => <Paper key={period._id} variant="outlined" sx={{ p: 2 }}><Typography component="h2" variant="h6">{period.label}</Typography><Typography>{period.subjectName}</Typography><Typography variant="body2">{new Date(period.opensAt).toLocaleString()} – {new Date(period.closesAt).toLocaleString()}</Typography><Chip label={period.submitted ? 'Response submitted' : period.state} size="small" /><Button disabled={busy || Boolean(period.submitted)} onClick={() => { setSelected(period); setRows([]); setRatings(null); setResponsePage(1); setError(''); }}>{portal === 'student' ? 'Give anonymous feedback' : portal === 'admin' ? 'Moderate period' : 'View final ratings'}</Button></Paper>)}
    <Stack direction="row" sx={{ justifyContent: 'space-between' }}><Button disabled={busy || loading || page <= 1} onClick={() => { setLoading(true); setPage(page - 1); }}>Previous periods</Button><Typography>Page {page} of {pages}</Typography><Button disabled={busy || loading || page >= pages} onClick={() => { setLoading(true); setPage(page + 1); }}>Next periods</Button></Stack>
    {selected && <Paper variant="outlined" sx={{ p: 2 }}><Stack spacing={2}><Typography component="h2" variant="h6">{selected.label}</Typography><Button disabled={busy} onClick={() => setSelected(null)}>Close selected period</Button>
      {portal === 'student' && <Box component="form" onSubmit={event => { event.preventDefault(); void run(async () => { await apiClient.post(`/feedback/periods/${selected._id}/responses`, scores); setSelected(null); setScores({ rating: 5, teachingQuality: 5, communication: 5, comments: '' }); }, 'Your anonymous response was submitted for moderation.'); }}><Stack spacing={2}>{([['rating', 'Overall rating'], ['teachingQuality', 'Teaching quality'], ['communication', 'Communication']] as const).map(([key, label]) => <TextField key={key} select label={label} value={scores[key]} disabled={busy} onChange={event => setScores({ ...scores, [key]: Number(event.target.value) })}>{[1, 2, 3, 4, 5].map(score => <MenuItem key={score} value={score}>{score}</MenuItem>)}</TextField>)}<TextField multiline minRows={3} label="Comments (optional, moderators only)" value={scores.comments} disabled={busy} slotProps={{ htmlInput: { maxLength: 2000 } }} onChange={event => setScores({ ...scores, comments: event.target.value })} /><Button type="submit" variant="contained" disabled={busy}>Submit anonymous response</Button></Stack></Box>}
      {portal === 'lecturer' && (ratings ? <Stack spacing={1}><Typography>Final ratings from five or more approved responses</Typography><Typography>Overall: {ratings.rating} / 5</Typography><Typography>Teaching quality: {ratings.teachingQuality} / 5</Typography><Typography>Communication: {ratings.communication} / 5</Typography></Stack> : <Typography>No final ratings summary is available. The period must close, moderation must finish and at least five responses must be approved.</Typography>)}
      {portal === 'admin' && <><Typography>Check comments for identifying details before approval. Moderation is final for each response. Finalize only after the fixed period closes and all responses are reviewed.</Typography>{rows.length === 0 && <Typography>No responses to moderate.</Typography>}{rows.map(row => <Paper key={row._id} variant="outlined" sx={{ p: 2 }}><Typography>Overall {row.rating} · Teaching {row.teachingQuality} · Communication {row.communication}</Typography><Typography sx={{ whiteSpace: 'pre-wrap' }}>{row.comments || 'No comment.'}</Typography><Chip size="small" label={row.moderation} />{row.moderation === 'pending' && <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>{(['approved', 'rejected'] as const).map(moderation => <Button key={moderation} disabled={busy} onClick={() => void run(() => apiClient.patch(`/feedback/periods/${selected._id}/moderation/${row._id}`, { moderation }), `Response ${moderation}.`)}>{moderation === 'approved' ? 'Approve response' : 'Reject response'}</Button>)}</Stack>}</Paper>)}<Stack direction="row"><Button disabled={busy || responsePage <= 1} onClick={() => setResponsePage(responsePage - 1)}>Previous responses</Button><Button disabled={busy || responsePage >= responsePages} onClick={() => setResponsePage(responsePage + 1)}>Next responses</Button></Stack><Button variant="contained" disabled={busy || selected.state === 'finalized' || new Date(selected.closesAt).getTime() > now} onClick={() => void run(async () => { await apiClient.post(`/feedback/periods/${selected._id}/finalize`, { expectedVersion: selected.version }); setSelected(null); }, 'Period finalized. Its lecturer summary is permanently fixed.')}>Finalize closed period</Button></>}
    </Stack></Paper>}
  </Stack></Box></AcademicPortalLayout>;
}
