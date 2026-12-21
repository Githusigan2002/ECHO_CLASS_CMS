import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField } from '@mui/material';
import { Link, useSearchParams } from 'react-router-dom';
import { AcademicPortalLayout } from '../../layouts/AcademicPortalLayout';
import { academicService, useTeachingPolicy, type Allocation, type TeachingPolicy, type TeachingPreview } from '../../services/academicService';
import { apiClient, apiErrorMessage, apiFieldErrors } from '../../services/apiClient';
import { resourceService, type ApiRecord } from '../../services/resourceService';
import { AcademicAllocationSelect } from './AcademicAllocationSelect';
import { AcademicRelationField } from './AcademicRelationField';
import { recordId, type Portal } from './portalConfig';
import { recordLabel } from './portalUtils';

const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const dateLabel = (value: unknown, zone?: string | null) => value ? new Date(String(value)).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: zone || undefined }) : 'Ongoing';
const emptySlot = { allocationId: '', classId: '', subjectId: '', lecturerId: '', day: 'Monday', startTime: '', endTime: '', room: '', validFrom: '', validUntil: '', timeZone: '', expectedVersion: 0 };

export function TeachingWorkspace({ portal }: { portal: Portal }) {
  const { policy, error, refresh } = useTeachingPolicy();
  return <AcademicPortalLayout portal={portal} title={portal === 'admin' ? 'Teaching and timetable' : 'My timetable'}><div className="platform-page">
    <div className="platform-heading"><div><h1>{portal === 'admin' ? 'Teaching and timetable' : 'My timetable'}</h1><p>Teaching responsibilities and weekly bookings are managed separately.</p></div><Link to={`/${portal === 'admin' ? 'admin' : portal}/attendance`}>Open session attendance</Link></div>
    {error && <Alert severity="error">{error} <Button onClick={refresh}>Retry</Button></Alert>}
    {!policy && !error && <p role="status">Loading teaching arrangements...</p>}
    {policy && <TeachingContent portal={portal} policy={policy} refreshPolicy={refresh} />}
  </div></AcademicPortalLayout>;
}

function TeachingContent({ portal, policy, refreshPolicy }: { portal: Portal; policy: TeachingPolicy; refreshPolicy: () => void }) {
  const [params, setParams] = useSearchParams();
  const tab = policy.enabled && portal !== 'student' && params.get('view') === 'allocations' ? 'allocations' : 'weekly';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [slots, setSlots] = useState<ApiRecord[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [loaded, setLoaded] = useState('');
  const [revision, setRevision] = useState(0);
  const key = `${tab}:${page}:${revision}:${policy.enabled}`;
  const loading = loaded !== key;
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [zone, setZone] = useState(policy.timeZone || deviceZone());
  const [hours, setHours] = useState(policy.attendanceWindowHours);
  const [preview, setPreview] = useState<TeachingPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [editor, setEditor] = useState<ApiRecord | 'new' | null>(null);
  const [creatingAllocation, setCreatingAllocation] = useState(false);
  const [action, setAction] = useState<{ kind: 'retire' | 'revoke'; row: ApiRecord } | null>(null);
  const [why, setWhy] = useState('');
  const [formError, setFormError] = useState('');
  useEffect(() => {
    let active = true;
    const request = tab === 'allocations' ? academicService.allocations({ page, limit: 10 }) : resourceService.list('timetables', page, 10);
    request.then(result => { if (active) { if (tab === 'allocations') setAllocations(result.data as Allocation[]); else setSlots(result.data); setTotal(result.pagination.total); setPages(result.pagination.pages); setError(''); } }).catch(caught => { if (active) setError(apiErrorMessage(caught)); }).finally(() => { if (active) setLoaded(key); });
    return () => { active = false; };
  }, [tab, page, key]);
  const refresh = () => { setRevision(old => old + 1); refreshPolicy(); };
  const navigate = (view: string, nextPage = 1) => { const next = new URLSearchParams(params); next.set('view', view); next.set('page', String(nextPage)); setParams(next); };
  const perform = async (operation: () => Promise<unknown>, message: string) => {
    setBusy(true); setError('');
    try { await operation(); setSuccess(message); refresh(); return true; } catch (caught) { setError(apiErrorMessage(caught)); return false; } finally { setBusy(false); }
  };
  const review = async () => {
    setBusy(true); setError('');
    try { const result = await apiClient.post<{ data: TeachingPreview }>('/academic/setup/preview', { timeZone: zone, attendanceWindowHours: hours }); setPreview(result.data.data); } catch (caught) { setError(apiErrorMessage(caught)); } finally { setBusy(false); }
  };
  const confirm = async () => {
    if (!preview) return;
    await perform(() => apiClient.post('/academic/setup/activate', { timeZone: preview.timeZone, attendanceWindowHours: preview.attendanceWindowHours, fingerprint: preview.fingerprint }), 'Teaching arrangements confirmed. Session attendance is available.');
  };
  return <>
    {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}{success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}
    {!policy.enabled && portal === 'admin' && <section className="platform-card"><h2>Confirm teaching arrangements</h2><p>Review the current weekly assignments and choose your institution timezone. Confirmed teaching responsibilities begin now; earlier teaching dates and attendance are retained as legacy records.</p><div className="academic-modal-form"><TextField label="Institution timezone" value={zone} onChange={event => { setZone(event.target.value); setPreview(null); }} helperText="Use an IANA timezone, for example Asia/Colombo." /><TextField label="Attendance marking window (hours)" type="number" value={hours} onChange={event => { setHours(Number(event.target.value)); setPreview(null); }} slotProps={{ htmlInput: { min: 1, max: 168, step: 1 } }} /></div><Button disabled={busy} onClick={() => void review()}>Review current teaching</Button>{preview && <><p>{preview.timetableRows} weekly rows; {preview.allocationCount} distinct teaching allocations. Timezone: {preview.timeZone}. Marking window: {preview.attendanceWindowHours} hours.</p>{preview.issues.length ? <Alert severity="warning">Resolve these records before confirming:<ul>{preview.issues.map((issue, index) => <li key={`${issue.id}:${index}`}>{issue.id}: {issue.message}</li>)}</ul></Alert> : <Button variant="contained" disabled={busy} onClick={() => void confirm()}>Confirm and enable session attendance</Button>}</>}</section>}
    {policy.enabled && <Alert severity="info" sx={{ mb: 2 }}>Institution timezone: {policy.timeZone}. Teaching access follows allocations; editing or retiring a weekly booking does not revoke an allocation.</Alert>}
    {policy.enabled && portal === 'admin' && <section className="platform-card"><h2>Attendance policy</h2><div className="platform-actions"><TextField size="small" sx={{ width: 260, maxWidth: '100%', flexShrink: 0 }} label="Marking window for newly held sessions" type="number" value={hours} onChange={event => setHours(Number(event.target.value))} slotProps={{ htmlInput: { min: 1, max: 168, step: 1 } }} /><Button disabled={busy} onClick={() => void perform(() => apiClient.patch('/academic/policy', { attendanceWindowHours: hours }), 'The marking window was updated for newly confirmed sessions.')}>Save marking window</Button></div><p>Existing held sessions keep their saved deadline. Administrator corrections require a reason.</p></section>}
    <div className="platform-actions"><Button onClick={refresh} disabled={loading || busy}>Refresh</Button>{policy.enabled && portal !== 'student' && <><Button onClick={() => navigate('weekly')}>Weekly timetable</Button><Button onClick={() => navigate('allocations')}>Teaching allocations</Button></>}{portal === 'admin' && (tab === 'allocations' ? <Button variant="contained" onClick={() => setCreatingAllocation(true)}>Add teaching allocation</Button> : <Button variant="contained" onClick={() => setEditor('new')}>Add weekly booking</Button>)}</div>
    <section className="platform-card"><p>{loading || error ? 'Loading...' : `${total} saved ${tab === 'allocations' ? 'allocations' : 'weekly bookings'}`}</p>{loading ? <p role="status">Loading saved teaching records...</p> : !error && <><div className="platform-table-wrap"><table className="platform-table"><thead><tr>{(tab === 'allocations' ? ['Class', 'Subject', 'Lecturer', 'Valid from', 'Valid until', 'Status', 'Actions'] : ['Class', 'Subject', 'Lecturer', 'Day', 'Time', 'Room', 'Date range', 'Status', 'Actions']).map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{tab === 'allocations' ? allocations.map(row => <tr key={row._id}><td>{recordLabel(row.classId)}</td><td>{recordLabel(row.subjectId)}</td><td>{recordLabel(row.lecturerId)}</td><td>{dateLabel(row.validFrom, policy.timeZone)}</td><td>{dateLabel(row.validUntil, policy.timeZone)}</td><td>{row.status}</td><td>{portal === 'admin' && row.status === 'active' && <Button onClick={() => { setAction({ kind: 'revoke', row }); setWhy(''); setFormError(''); }}>Revoke allocation</Button>}</td></tr>) : slots.map(row => <tr key={row._id}><td>{recordLabel(row.classId)}</td><td>{recordLabel(row.subjectId)}</td><td>{recordLabel(row.lecturerId)}</td><td>{String(row.day)}</td><td>{String(row.startTime)} - {String(row.endTime)}</td><td>{String(row.room || 'Unassigned')}</td><td>{row.validFrom ? `${row.validFrom} to ${row.validUntil}` : 'Legacy: validity not recorded'}</td><td>{row.isActive === false ? 'Retired' : 'Active'}</td><td>{portal === 'admin' && row.isActive !== false && <div className="platform-actions"><Button onClick={() => setEditor(row)}>Edit booking</Button><Button onClick={() => { setAction({ kind: 'retire', row }); setWhy(''); setFormError(''); }}>Retire booking</Button></div>}</td></tr>)}</tbody></table></div>{!(tab === 'allocations' ? allocations : slots).length && <p>No teaching records found.</p>}<div className="platform-pagination"><Button disabled={page <= 1} onClick={() => navigate(tab, page - 1)}>Previous</Button><span>Page {page} of {Math.max(1, pages)}</span><Button disabled={page >= pages} onClick={() => navigate(tab, page + 1)}>Next</Button></div></>}</section>
    <Dialog open={Boolean(editor)} onClose={() => setEditor(null)} maxWidth="md" fullWidth><DialogTitle>{editor === 'new' ? 'Add' : 'Edit'} weekly booking</DialogTitle><DialogContent>{editor && <WeeklyEditor key={editor === 'new' ? 'new' : editor._id} item={editor === 'new' ? undefined : editor} policy={policy} zone={zone} onSave={() => { setEditor(null); setSuccess('Weekly booking saved.'); refresh(); }} onCancel={() => setEditor(null)} />}</DialogContent></Dialog>
    <Dialog open={creatingAllocation} onClose={() => setCreatingAllocation(false)} maxWidth="md" fullWidth><DialogTitle>Add teaching allocation</DialogTitle><DialogContent>{creatingAllocation && <AllocationEditor onSave={() => { setCreatingAllocation(false); setSuccess('Teaching allocation saved.'); refresh(); }} onCancel={() => setCreatingAllocation(false)} />}</DialogContent></Dialog>
    <Dialog open={Boolean(action)} onClose={() => !busy && setAction(null)} maxWidth="sm" fullWidth><DialogTitle>{action?.kind === 'revoke' ? 'Revoke teaching allocation' : 'Retire weekly booking'}</DialogTitle><DialogContent><p>{action?.kind === 'revoke' ? 'Future linked sessions are cancelled. Historical sessions and attendance remain available to their owners.' : 'This weekly booking stops recurring. Existing dated sessions remain separate bookings and must be reviewed individually.'}</p><TextField autoFocus fullWidth required multiline label="Reason" value={why} onChange={event => setWhy(event.target.value)} />{formError && <Alert severity="error">{formError}</Alert>}</DialogContent><DialogActions><Button disabled={busy} onClick={() => setAction(null)}>Back</Button><Button disabled={busy || !why.trim()} onClick={async () => { if (!action) return; const path = action.kind === 'revoke' ? `/academic/allocations/${action.row._id}/revoke` : `/academic/timetables/${action.row._id}/retire`; setBusy(true); try { await apiClient.post(path, { reason: why, ...(action.kind === 'retire' ? { expectedVersion: Number(action.row.version || 0) } : {}) }); setAction(null); refresh(); } catch (caught) { setFormError(apiErrorMessage(caught)); } finally { setBusy(false); } }}>Confirm {action?.kind === 'revoke' ? 'revocation' : 'retirement'}</Button></DialogActions></Dialog>
  </>;
}

function WeeklyEditor({ item, policy, zone, onSave, onCancel }: { item?: ApiRecord; policy: TeachingPolicy; zone: string; onSave: () => void; onCancel: () => void }) {
  const [form, setForm] = useState(() => ({ ...emptySlot, ...Object.fromEntries(Object.keys(emptySlot).map(key => [key, key.endsWith('Id') ? recordId(item?.[key]) : item?.[key] ?? emptySlot[key as keyof typeof emptySlot]])), timeZone: policy.timeZone || zone, expectedVersion: Number(item?.version || 0) }));
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const values = policy.enabled ? { allocationId: form.allocationId, day: form.day, startTime: form.startTime, endTime: form.endTime, room: form.room, validFrom: form.validFrom, validUntil: form.validUntil, ...(item ? { expectedVersion: form.expectedVersion } : {}) } : { classId: form.classId, subjectId: form.subjectId, lecturerId: form.lecturerId, day: form.day, startTime: form.startTime, endTime: form.endTime, room: form.room, timeZone: form.timeZone, ...(item ? { expectedVersion: form.expectedVersion } : {}) };
      if (item) await apiClient.patch(`/academic/timetables/${item._id}`, values); else await apiClient.post('/academic/timetables', values);
      onSave();
    } catch (caught) { setError(apiErrorMessage(caught)); } finally { setBusy(false); }
  };
  return <form onSubmit={submit}>{error && <Alert severity="error">{error}</Alert>}<fieldset disabled={busy} style={{ border: 0, padding: 0 }}><div className="academic-modal-form">{policy.enabled ? <AcademicAllocationSelect value={String(form.allocationId)} onChange={value => setForm(old => ({ ...old, allocationId: value }))} /> : <>{(['classId', 'subjectId', 'lecturerId'] as const).map(key => <AcademicRelationField key={`${key}:${key !== 'classId' ? form.classId : ''}`} field={{ key, relation: { classId: 'classes', subjectId: 'subjects', lecturerId: 'lecturers' }[key], label: { classId: 'Class', subjectId: 'Subject', lecturerId: 'Lecturer' }[key], required: true }} form={form} onChange={value => setForm(old => ({ ...old, [key]: value, ...(key === 'classId' ? { subjectId: '', lecturerId: '' } : {}) }))} />)}<TextField label="Institution timezone" required value={form.timeZone} onChange={event => setForm(old => ({ ...old, timeZone: event.target.value }))} /></>}
    <TextField select label="Weekday" value={form.day} onChange={event => setForm(old => ({ ...old, day: event.target.value }))}>{['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => <MenuItem key={day} value={day}>{day}</MenuItem>)}</TextField>{(['startTime', 'endTime'] as const).map(key => <TextField key={key} required label={key === 'startTime' ? 'Start time' : 'End time'} type="time" value={form[key]} onChange={event => setForm(old => ({ ...old, [key]: event.target.value }))} slotProps={{ inputLabel: { shrink: true } }} />)}<TextField label="Room" value={form.room} onChange={event => setForm(old => ({ ...old, room: event.target.value }))} />{policy.enabled && (['validFrom', 'validUntil'] as const).map(key => <TextField key={key} required label={key === 'validFrom' ? 'First date' : 'Last date (inclusive)'} type="date" value={form[key]} onChange={event => setForm(old => ({ ...old, [key]: event.target.value }))} slotProps={{ inputLabel: { shrink: true } }} />)}</div></fieldset><div className="platform-actions"><Button onClick={onCancel} disabled={busy}>Back</Button><Button type="submit" variant="contained" disabled={busy}>Save weekly booking</Button></div></form>;
}

function AllocationEditor({ onSave, onCancel }: { onSave: () => void; onCancel: () => void }) {
  const [form, setForm] = useState({ classId: '', subjectId: '', lecturerId: '', validFrom: '', validUntil: '' });
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [errors, setErrors] = useState<Record<string, string>>({});
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    try { await apiClient.post('/academic/allocations', { ...form, validFrom: new Date(form.validFrom).toISOString(), validUntil: form.validUntil ? new Date(form.validUntil).toISOString() : null }); onSave(); } catch (caught) { setError(apiErrorMessage(caught)); setErrors(apiFieldErrors(caught)); } finally { setBusy(false); }
  };
  return <form onSubmit={submit}>{error && <Alert severity="error">{error}</Alert>}<p>Validity is explicit. Multiple lecturers may hold separate allocations for the same class and subject; their bookings still cannot overlap.</p><fieldset disabled={busy} style={{ border: 0, padding: 0 }}><div className="academic-modal-form">{(['classId', 'subjectId', 'lecturerId'] as const).map(key => <AcademicRelationField key={`${key}:${key === 'subjectId' ? form.classId : ''}`} field={{ key, relation: { classId: 'classes', subjectId: 'subjects', lecturerId: 'lecturers' }[key], label: { classId: 'Class', subjectId: 'Subject', lecturerId: 'Lecturer' }[key], required: true }} form={key === 'lecturerId' ? { lecturerId: form.lecturerId } : form} onChange={value => setForm(old => ({ ...old, [key]: value, ...(key === 'classId' ? { subjectId: '' } : {}) }))} error={errors[key]} />)}{(['validFrom', 'validUntil'] as const).map(key => <TextField key={key} label={key === 'validFrom' ? 'Allocation starts (device local time)' : 'Allocation ends (optional, device local time)'} type="datetime-local" required={key === 'validFrom'} value={form[key]} onChange={event => setForm(old => ({ ...old, [key]: event.target.value }))} slotProps={{ inputLabel: { shrink: true } }} />)}</div></fieldset><div className="platform-actions"><Button disabled={busy} onClick={onCancel}>Back</Button><Button variant="contained" disabled={busy} type="submit">Save allocation</Button></div></form>;
}
