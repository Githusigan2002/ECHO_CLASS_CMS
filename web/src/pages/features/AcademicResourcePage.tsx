import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, TextField } from '@mui/material';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AcademicPortalLayout } from '../../layouts/AcademicPortalLayout';
import { apiClient, apiErrorMessage, apiFieldErrors } from '../../services/apiClient';
import { getSession } from '../../services/authService';
import { canEditRecord, canResourceAction } from '../../services/permissions';
import { portalService } from '../../services/portalService';
import { resourceService, type ApiRecord } from '../../services/resourceService';
import { fieldsFor, portalDefinitions, recordId, safeUrl, type Field, type Portal } from './portalConfig';
import { formBody, localDateTime, recordLabel, normalizePerson, optionParents } from './portalUtils';
import { usePortalRecords } from './usePortalRecords';
import { AcademicRelationField } from './AcademicRelationField';
import { PrivateAttachments, PrivateFilePicker } from '../../components/PrivateFiles';
import { AssessmentEditor, TaskAssessmentQueue } from './CourseworkAssessment';

type Props = { portal: Portal; resource: string; title: string; writable?: boolean; template?: Record<string, unknown>; personMode?: 'create' | 'edit' | 'detail' };
function labelFor(key: string, resource: string) { return portalDefinitions[resource].fields.find(f => f.key === key)?.label || ({ name: 'Name', email: 'Email', accountStatus: 'Account access', createdAt: 'Created', publishedAt: 'Published', submittedAt: 'Submitted', isRead: 'Read', assignmentId: 'Assignment', practicalExerciseId: 'Exercise' } as Record<string, string>)[key] || key; }
function Value({ value, field }: { value: unknown; field: string }) {
  if (field === 'fileIds') return <PrivateAttachments ids={value} />;
  if (field === 'legacyFileCount') return Number(value) > 0 ? <span>{String(value)} unverified legacy file reference(s). Contact your university for recovery.</span> : <span>None</span>;
  if (value == null || value === '') return <span className="platform-muted">Not recorded</span>;
  if (['fileUrl', 'externalUrl', 'website'].includes(field)) { const url = safeUrl(value); return url ? <a href={url} target="_blank" rel="noopener noreferrer">Open link ↗</a> : <span>Link unavailable</span>; }
  if (['date', 'dueDate', 'createdAt', 'publishedAt', 'submittedAt', 'incidentDate', 'joiningDate', 'enrollmentDate', 'expiresAt'].includes(field)) {
    const date = new Date(String(value));
    return <>{Number.isNaN(date.getTime()) ? 'Not recorded' : date.toLocaleString(undefined, { dateStyle: 'medium', ...(['dueDate', 'submittedAt', 'publishedAt', 'expiresAt'].includes(field) ? { timeStyle: 'short' as const } : {}) })}</>;
  }
  if (typeof value === 'boolean') return <span className={`platform-badge ${value ? 'platform-active' : ''}`}>{value ? 'Yes' : 'No'}</span>;
  if (['status', 'priority'].includes(field)) return <span className={`platform-badge platform-${String(value)}`}>{recordLabel(value)}</span>;
  return <span className="academic-cell">{recordLabel(value)}</span>;
}

function Editor({ resource, portal, item, template, onSave, onCancel, onGuardChange }: { resource: string; portal: Portal; item?: ApiRecord; template?: Record<string, unknown>; onSave: (body: Record<string, unknown>) => Promise<void>; onCancel: () => void; onGuardChange?: (value: { dirty: boolean; busy: boolean }) => void }) {
  const fields = fieldsFor(resource, portal, Boolean(item));
  const [form, setForm] = useState<Record<string, unknown>>(() => Object.fromEntries(fields.map(f => {
    const value = item?.[f.key] ?? template?.[f.key] ?? f.default ?? '';
    return [f.key, f.key === 'fileIds' ? (Array.isArray(value) ? value.map(recordId) : []) : f.key === 'password' ? '' : f.relation ? recordId(value) : f.type === 'datetime-local' ? localDateTime(value) : f.type === 'date' ? String(value).slice(0, 10) : Array.isArray(value) ? value.join(',') : value];
  })));
  const [busy, setBusy] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const errorSummary = useRef<HTMLDivElement>(null);
  useEffect(() => { if (error) errorSummary.current?.focus(); }, [error]);
  const [initialForm] = useState(() => JSON.stringify(form));
  const dirty = JSON.stringify(form) !== initialForm;
  useEffect(() => { onGuardChange?.({ dirty, busy: busy || uploadBusy }); }, [dirty, busy, uploadBusy, onGuardChange]);
  useEffect(() => () => onGuardChange?.({ dirty: false, busy: false }), [onGuardChange]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const change = (field: Field, value: unknown) => setForm(old => {
    const next = { ...old, [field.key]: value };
    const dependent: Record<string, string[]> = { facultyId: ['departmentId', 'courseId', 'batchId', 'classId'], departmentId: ['courseId', 'batchId', 'classId'], courseId: ['batchId', 'classId'], batchId: ['classId'], classId: ['subjectId'], studentId: ['subjectId'] };
    for (const key of dependent[field.key] || []) if (fields.some(f => f.key === key)) next[key] = '';
    return next;
  });
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setFieldErrors({});
    try {
      const body = formBody(fields, form);
      for (const f of fields) if (f.required && (body[f.key] === '' || body[f.key] == null || Array.isArray(body[f.key]) && (body[f.key] as unknown[]).length === 0)) throw new Error(`${f.label} is required.`);
      if (resource === 'feedback' && portal === 'student') body.isAnonymous = template?.isAnonymous === true;
      if (resource === 'timetables' && String(body.endTime) <= String(body.startTime)) throw new Error('End time must be after start time.');
      if (resource === 'resources' && !(body.fileIds as string[] | undefined)?.length && !body.externalUrl && !item?.legacyFileCount) throw new Error('Upload a private file or provide an external resource URL.');
      if (resource === 'practical-submissions' && portal === 'student' && !(body.fileIds as string[] | undefined)?.length && !body.submissionText) throw new Error('Upload a private file or provide your submission text.');
      await onSave(body);
    } catch (err) { setError(apiErrorMessage(err)); setFieldErrors(apiFieldErrors(err)); } finally { setBusy(false); }
  };
  return <form onSubmit={submit}>{error && <Alert ref={errorSummary} tabIndex={-1} severity="error" sx={{ mb: 2 }}>{error}</Alert>}<fieldset disabled={busy || uploadBusy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}><div className="academic-modal-form">{fields.map(f => {
    if (f.type === 'private-file') return null;
    if (f.type === 'checkbox') return <FormControlLabel key={f.key} label={f.label} control={<Checkbox checked={Boolean(form[f.key])} onChange={e => change(f, e.target.checked)} />} />;
    if (f.relation) return <AcademicRelationField key={`${f.key}:${JSON.stringify(optionParents(f, form))}`} field={f} form={form} onChange={value => change(f, value)} error={fieldErrors[f.key]} />;
    const selectedValue = String(form[f.key] ?? '');
    return <TextField key={f.key} className={f.type === 'textarea' ? 'wide' : ''} fullWidth label={f.label} error={Boolean(fieldErrors[f.key])} required={f.required} type={f.type === 'textarea' || f.type === 'select' || f.relation ? 'text' : f.type || 'text'} select={Boolean(f.relation || f.type === 'select')} multiline={f.type === 'textarea'} minRows={f.type === 'textarea' ? 4 : undefined} value={selectedValue} onChange={e => change(f, e.target.value)} slotProps={{ inputLabel: ['date', 'time', 'datetime-local'].includes(f.type || '') ? { shrink: true } : {}, htmlInput: { min: f.min, max: f.max, minLength: f.type === 'password' ? 8 : undefined, step: f.type === 'number' ? 'any' : undefined } }} helperText={fieldErrors[f.key] || (f.key === 'fileUrl' ? 'Provide a link to an existing hosted file.' : f.key === 'accountStatus' ? 'Controls sign-in access independently of academic profile status.' : undefined)}>
      {f.options ? [...f.options, ...(selectedValue && !f.options.includes(selectedValue) ? [selectedValue] : [])].map(option => <MenuItem key={option} value={option}>{option.replaceAll('_', ' ')}</MenuItem>) : undefined}
    </TextField>;
  })}</div></fieldset>{fields.some(f => f.key === 'fileIds') && <PrivateFilePicker target={{ ...template, ...form, resource, ...(item ? { recordId: item._id } : {}) }} value={Array.isArray(form.fileIds) ? form.fileIds as string[] : []} onChange={fileIds => setForm(old => ({ ...old, fileIds }))} disabled={busy} onBusyChange={setUploadBusy} />}<div className="platform-actions" style={{ justifyContent: 'flex-end', marginTop: 24 }}><Button disabled={busy} onClick={onCancel}>Cancel</Button><Button type="submit" variant="contained" disabled={busy || uploadBusy}>{busy ? 'Saving…' : item ? 'Save changes' : portal === 'student' ? 'Submit' : 'Create record'}</Button></div></form>;
}

export function AcademicResourcePage(props: Props) {
  const location = useLocation();
  return <ResourceWorkspace key={`${props.portal}:${props.resource}:${location.pathname}`} {...props} />;
}
function ResourceWorkspace({ portal, resource, title, writable = false, template, personMode }: Props) {
  const definition = portalDefinitions[resource];
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const search = searchParams.get('search') || '';
  const status = searchParams.get('status') || '';
  const sort = searchParams.get('sort') || 'createdAt';
  const { items, pagination, loading, error, refresh } = usePortalRecords(resource, { page, limit: 10, search, sort, ...(status ? { [resource === 'notifications' ? 'isRead' : 'status']: status } : {}) });
  const setPage = (value: number) => { const next = new URLSearchParams(searchParams); next.set('page', String(value)); setSearchParams(next); };
  const [editing, setEditing] = useState<ApiRecord | 'new' | null>(null);
  const [inspecting, setInspecting] = useState<ApiRecord | null>(null);
  const [deleting, setDeleting] = useState<ApiRecord | null>(null);
  const [placementReason, setPlacementReason] = useState('');
  const [submission, setSubmission] = useState<ApiRecord | null>(null);
  const [assessing, setAssessing] = useState<ApiRecord | null>(null);
  const [queue, setQueue] = useState<ApiRecord | null>(null);
  const [transition, setTransition] = useState<{ item: ApiRecord; status: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [success, setSuccess] = useState('');
  const [editorGuard, setEditorGuard] = useState({ dirty: false, busy: false });
  const dismissEditor = (close: () => void) => {
    if (editorGuard.busy) return;
    if (!editorGuard.dirty || window.confirm('Discard your unsaved changes?')) close();
  };
  const { id } = useParams();
  const navigate = useNavigate();
  const session = getSession();
  const retry = refresh;
  const role = portal === 'admin' ? 'university_admin' : portal;
  const anonymous = resource === 'feedback' && template?.isAnonymous === true;
  const canEdit = (item: ApiRecord) => writable && canEditRecord(role, resource, item, session?.id);
  const canCreate = writable && canResourceAction(role, resource, 'create') && !['universities', 'assignment-submissions', 'practical-submissions'].includes(resource) && !(portal === 'admin' && resource === 'harassment-reports');
  const canDelete = (item: ApiRecord) => canResourceAction(role, resource, 'delete') && canEdit(item) && portal !== 'student' && !['universities', 'harassment-reports', 'assignment-submissions', 'practical-submissions', 'notifications', 'grades'].includes(resource) && (!['assignments', 'practicals'].includes(resource) || item.status === 'draft');
  const filtered = items;
  const pages = Math.max(1, pagination.pages);
  const currentPage = page;
  const [handoff, setHandoff] = useState<{ email: string; password: string } | null>(null);
  const save = async (body: Record<string, unknown>, item?: ApiRecord) => {
    await portalService.save(resource, { ...body, ...(item && (['assignments', 'practicals', 'resources'].includes(resource) || resource.endsWith('-submissions')) ? { expectedVersion: Number(item.version || 0) } : {}) }, item?._id);
    setEditing(null); setSuccess('Your changes have been saved.');
    if (personMode === 'create') setHandoff({ email: String(body.email), password: String(body.password) });
    else if (personMode) navigate(`/admin/${resource}`);
    else refresh();
  };
  const act = async (operation: () => Promise<unknown>, message: string) => { setBusy(true); setActionError(''); try { await operation(); setSuccess(message); setDeleting(null); refresh(); } catch (err) { setActionError(apiErrorMessage(err)); } finally { setBusy(false); } };
  const startSubmission = async (task: ApiRecord) => {
    setBusy(true); setActionError('');
    try { const child = resource === 'assignments' ? 'assignment-submissions' : 'practical-submissions', field = resource === 'assignments' ? 'assignmentId' : 'practicalExerciseId'; const result = await resourceService.list(child, 1, 1, { [field]: task._id }); const existing = result.data[0]; if (existing?.submissionLocked) throw new Error('This work is being assessed and cannot be replaced.'); setSubmission({ ...task, existingSubmission: existing }); } catch (caught) { setActionError(apiErrorMessage(caught)); } finally { setBusy(false); }
  };
  const detail = (item: ApiRecord): ReactNode => <><dl className="academic-details">{[...new Set([...definition.columns, ...definition.fields.map(f => f.key), ...(definition.people ? ['accountStatus'] : []), 'createdAt', ...(Object.hasOwn(item, 'legacyFileCount') ? ['legacyFileCount'] : [])])].filter(k => k !== 'password' && !(portal === 'student' && k === 'adminNotes')).map(key => <div key={key}><dt>{labelFor(key, resource)}</dt><dd><Value field={key} value={item[key]} /></dd></div>)}</dl>{['assignments', 'practicals'].includes(resource) && portal === 'student' && <p>Use Submit work to upload a private file{resource === 'practicals' ? ' or your lab response' : ''}. Closed tasks do not accept submissions.</p>}</>;
  const [selected, setSelected] = useState<ApiRecord>();
  const [detailLoading, setDetailLoading] = useState(Boolean(id));
  const [detailError, setDetailError] = useState('');
  useEffect(() => {
    let active = true;
    if (id) portalService.get(resource, id).then(item => { if (active) { setSelected(definition.people ? normalizePerson(item) : item); setDetailError(''); } }).catch(caught => { if (active) setDetailError(apiErrorMessage(caught)); }).finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [resource, id, definition.people]);
  const directory = `/admin/${resource}`;
  const updateFilter = (key: string, value: string) => { const next = new URLSearchParams(searchParams); if (value) next.set(key, value); else next.delete(key); next.delete('page'); setSearchParams(next); };
  return <AcademicPortalLayout portal={portal} title={title}><div className="platform-page"><div className="platform-heading"><div><div className="platform-eyebrow">{portal === 'admin' ? 'UNIVERSITY ADMINISTRATION' : portal.toUpperCase() + ' WORKSPACE'}</div><h1>{personMode === 'create' ? `Add ${definition.singular.toLowerCase()}` : personMode === 'edit' ? `Edit ${definition.singular.toLowerCase()}` : title}</h1><p>{anonymous ? 'Submit teaching feedback without linking your account to the stored feedback record.' : definition.description}</p></div><div className="platform-actions">{personMode ? <Link to={directory}>Back to directory</Link> : <><button onClick={retry} disabled={loading}>Refresh</button>{canCreate && <button className="platform-primary" disabled={loading || Boolean(error)} onClick={() => definition.people ? navigate(`${directory}/add`) : setEditing('new')}>{portal === 'student' ? 'Submit ' : 'Add '}{definition.singular.toLowerCase()}</button>}</>}</div></div>
    {detailError && <Alert severity="error" sx={{ mb: 2 }}>{detailError}</Alert>}{error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}{actionError && <Alert severity="error" sx={{ mb: 2 }}>{actionError}</Alert>}{success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}
    {portal !== 'student' && resource === 'feedback' && <Alert severity="info" sx={{ mb: 2 }}>Only ordinary feedback is available here. Anonymous teaching feedback uses the separate moderated workflow and final aggregate publication rules.</Alert>}
    {personMode ? detailLoading ? <div className="platform-card" role="status">Loading profile…</div> : !error && !detailError && (personMode !== 'create' && !selected ? <div className="platform-card">This profile could not be found.</div> : <section className="platform-card">{personMode === 'detail' && selected ? <>{detail(selected)}<div className="platform-actions" style={{ marginTop: 24 }}><Link className="platform-primary" to={`${directory}/edit/${id}`}>Edit profile</Link></div></> : (handoff ? <div><Alert severity="success">Account created. Share these initial credentials privately with the account owner, then verify their first sign-in.</Alert><dl className="academic-details"><div><dt>Email</dt><dd>{handoff.email}</dd></div><div><dt>Initial password</dt><dd>{handoff.password}</dd></div></dl><Button onClick={() => { setHandoff(null); navigate(directory); }}>Clear credentials</Button><p>The password is shown only in this view and is cleared when you leave.</p></div> : <Editor resource={resource} portal={portal} item={selected} onSave={body => save(body, selected)} onGuardChange={setEditorGuard} onCancel={() => dismissEditor(() => navigate(directory))} />)}</section>) : <>
      {!anonymous && <div className="platform-stats">{[['Matching records', pagination.total], ['On this page', items.length], ...(resource === 'grades' ? [['Average mark on this page', items.some(i => typeof i.marks === 'number') ? (items.filter(i => typeof i.marks === 'number').reduce((sum, i) => sum + Number(i.marks), 0) / items.filter(i => typeof i.marks === 'number').length).toFixed(1) : 'Not recorded']] : []), ...(resource === 'notifications' ? [['Unread on this page', items.filter(i => !i.isRead).length]] : [])].map(([label, value]) => <div className="platform-card" key={label}><small>{label}</small><strong className="platform-number">{loading || error ? '—' : value}</strong></div>)}</div>}
      {anonymous && <Alert severity="info" sx={{ mb: 2 }}>Anonymous feedback is not linked to your account and does not appear in your personal feedback history.</Alert>}
      {!anonymous && <section className="platform-card"><div className="platform-toolbar"><input aria-label={`Search ${title}`} placeholder={`Search ${title.toLowerCase()}…`} value={search} onChange={e => updateFilter('search', e.target.value)} /><select aria-label="Filter status" value={status} onChange={e => updateFilter('status', e.target.value)}><option value="">All statuses</option>{(resource === 'notifications' ? ['true', 'false'] : (definition.fields.find(field => field.key === 'status')?.options || (['assignments', 'practicals'].includes(resource) ? ['draft', 'published', 'closed'] : resource === 'universities' ? ['active', 'pending', 'suspended', 'inactive'] : []))).map(s => <option key={s} value={s}>{s === 'true' ? 'Read' : s === 'false' ? 'Unread' : s.replaceAll('_', ' ')}</option>)}</select><select aria-label="Sort records" value={sort} onChange={event => updateFilter('sort', event.target.value)}><option value="createdAt">Newest first</option><option value="_id">Record ID</option>{['name', 'code', 'studentId', 'lecturerId', 'title'].filter(key => definition.columns.includes(key) && !(definition.people && key === 'name')).map(key => <option key={key} value={key}>{labelFor(key, resource)}</option>)}</select></div>
        {loading ? <div className="platform-empty" role="status">Loading saved records…</div> : error ? <div className="platform-empty">Data is unavailable. Use Refresh to try again.</div> : !filtered.length ? <div className="platform-empty"><h3>No records found</h3>{page > 1 && <Button onClick={() => setPage(1)}>Return to first page</Button>}<p>{search || status ? 'Try a different search or status filter.' : 'Saved records will appear here when available.'}</p></div> : <><div className="platform-table-wrap"><table className="platform-table"><thead><tr>{definition.columns.map(key => <th key={key} scope="col">{labelFor(key, resource)}</th>)}<th scope="col">Actions</th></tr></thead><tbody>{filtered.map(item => <tr key={item._id}>{definition.columns.map(key => <td key={key}><Value field={key} value={item[key]} /></td>)}<td><div className="platform-actions"><button onClick={() => definition.people ? navigate(`${directory}/${item._id}`) : setInspecting(item)}>Details</button>{portal !== 'student' && ['assignments', 'practicals'].includes(resource) && <><button onClick={() => setQueue(item)}>Assessment queue</button><button disabled={busy} onClick={() => setTransition({ item, status: item.status === 'published' ? 'closed' : 'published' })}>{item.status === 'draft' ? 'Publish task' : item.status === 'published' ? 'Close submissions' : 'Reopen submissions'}</button></>}{canEdit(item) && <button disabled={loading} onClick={() => definition.people ? navigate(`${directory}/edit/${item._id}`) : (resource === 'grades' || resource.endsWith('-submissions') && portal !== 'student' ? setAssessing(item) : setEditing(item))}>{(resource === 'grades' || resource.endsWith('-submissions')) && portal !== 'student' ? 'Assess' : resource.endsWith('-submissions') ? 'Replace work' : 'Edit'}</button>}{canDelete(item) && <button onClick={() => { setActionError(''); setPlacementReason(''); setDeleting(item); }}>{definition.people ? 'Deactivate' : 'Delete'}</button>}{definition.people && item.status === 'inactive' && <button disabled={busy} onClick={() => void act(() => apiClient.patch(`/people/${resource}/${item._id}/reactivate`), 'Account reactivated.')}>Reactivate</button>}{portal === 'student' && ['assignments', 'practicals'].includes(resource) && item.status === 'published' && <button disabled={busy} onClick={() => void startSubmission(item)}>Submit work</button>}{resource === 'notifications' && (portal !== 'admin' || recordId(item.userId) === session?.id) && <button disabled={busy} onClick={() => void act(() => resourceService.update(resource, item._id, { isRead: !item.isRead, readAt: !item.isRead ? new Date().toISOString() : null }), 'Read status updated.')}>{item.isRead ? 'Mark unread' : 'Mark read'}</button>}</div></td></tr>)}</tbody></table></div><div className="platform-pagination"><button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous</button><span>Page {currentPage} of {pages}</span><button disabled={currentPage >= pages} onClick={() => setPage(currentPage + 1)}>Next</button></div></>}
      </section>}
    </>}
    <Dialog className={portal === 'admin' ? 'ua-dialog' : 'academic-role-dialog'} open={Boolean(editing)} onClose={() => dismissEditor(() => setEditing(null))} maxWidth="md" fullWidth><DialogTitle>{editing === 'new' ? 'Add' : 'Edit'} {definition.singular.toLowerCase()}</DialogTitle><DialogContent>{editing && <Editor key={editing === 'new' ? 'new' : editing._id} resource={resource} portal={portal} item={editing === 'new' ? undefined : editing} template={template} onSave={body => save(body, editing === 'new' ? undefined : editing || undefined)} onGuardChange={setEditorGuard} onCancel={() => dismissEditor(() => setEditing(null))} />}</DialogContent></Dialog>
    <Dialog className={portal === 'admin' ? 'ua-dialog' : 'academic-role-dialog'} open={Boolean(inspecting)} onClose={() => setInspecting(null)} maxWidth="md" fullWidth><DialogTitle>{definition.singular} details</DialogTitle><DialogContent>{inspecting && detail(inspecting)}</DialogContent><DialogActions><Button onClick={() => setInspecting(null)}>Close</Button></DialogActions></Dialog>
    <Dialog className={portal === 'admin' ? 'ua-dialog' : 'academic-role-dialog'} open={Boolean(deleting)} onClose={() => !busy && setDeleting(null)} maxWidth="xs" fullWidth><DialogTitle>{definition.people ? 'Deactivate account?' : 'Delete record?'}</DialogTitle><DialogContent><p>{definition.people ? 'The account will lose access. Academic records will be retained.' : 'This permanently deletes the selected record. Referenced records cannot be deleted.'}</p>{resource === 'students' && <TextField fullWidth required multiline label="Placement/status change reason" value={placementReason} onChange={event => setPlacementReason(event.target.value)} />}{actionError && <Alert severity="error">{actionError}</Alert>}</DialogContent><DialogActions><Button disabled={busy} onClick={() => setDeleting(null)}>Cancel</Button><Button color="error" disabled={busy || (resource === 'students' && !placementReason.trim())} onClick={() => deleting && void act(() => apiClient.delete(`/${definition.people ? 'people' : 'data'}/${resource}/${deleting._id}`, { data: resource === 'students' ? { placementReason } : { expectedVersion: Number(deleting.version || 0) } }), definition.people ? 'Account deactivated.' : 'Record deleted.')}>{busy ? 'Working…' : definition.people ? 'Deactivate' : 'Delete'}</Button></DialogActions></Dialog>
    <Dialog className={portal === 'admin' ? 'ua-dialog' : 'academic-role-dialog'} open={Boolean(submission)} onClose={() => dismissEditor(() => setSubmission(null))} maxWidth="md" fullWidth><DialogTitle>{submission?.existingSubmission ? 'Replace' : 'Submit'}: {String(submission?.title || '')}</DialogTitle><DialogContent>{submission && <Editor resource={resource === 'assignments' ? 'assignment-submissions' : 'practical-submissions'} portal="student" item={submission.existingSubmission as ApiRecord | undefined} template={{ [resource === 'assignments' ? 'assignmentId' : 'practicalExerciseId']: submission._id }} onSave={async body => { const child = resource === 'assignments' ? 'assignment-submissions' : 'practical-submissions'; const existing = submission.existingSubmission as ApiRecord | undefined; await portalService.save(child, { ...body, [resource === 'assignments' ? 'assignmentId' : 'practicalExerciseId']: submission._id, ...(existing ? { expectedVersion: Number(existing.version || 0) } : {}) }, existing?._id); setSubmission(null); navigate(`/student/${child}`); }} onGuardChange={setEditorGuard} onCancel={() => dismissEditor(() => setSubmission(null))} />}</DialogContent></Dialog>
    <Dialog open={Boolean(assessing)} onClose={() => setAssessing(null)} fullWidth maxWidth="md" className="academic-role-dialog"><DialogTitle>Assess result</DialogTitle><DialogContent>{assessing && <AssessmentEditor key={assessing._id} resource={resource} item={assessing} administrator={portal === 'admin'} onSaved={() => { setAssessing(null); setSuccess('Assessment saved. Results become visible only after release.'); refresh(); }} onCancel={() => setAssessing(null)} />}</DialogContent></Dialog>
    {queue && <TaskAssessmentQueue resource={resource} task={queue} administrator={portal === 'admin'} onClose={() => setQueue(null)} />}
    <Dialog open={Boolean(transition)} onClose={() => !busy && setTransition(null)} fullWidth maxWidth="sm"><DialogTitle>{transition?.status === 'closed' ? 'Close submissions?' : 'Publish coursework?'}</DialogTitle><DialogContent><p>{transition?.status === 'closed' ? 'Students will keep access to existing coursework and results. New or replacement submissions will stop.' : 'Eligible students will see this coursework and can submit work. Late work remains accepted and labeled late.'}</p></DialogContent><DialogActions><Button disabled={busy} onClick={() => setTransition(null)}>Cancel</Button><Button disabled={busy} onClick={() => { if (!transition) return; const selected = transition; setTransition(null); void act(() => resourceService.update(resource, selected.item._id, { status: selected.status, expectedVersion: Number(selected.item.version || 0) }), 'Coursework state updated.'); }}>Confirm coursework state</Button></DialogActions></Dialog>
  </div></AcademicPortalLayout>;
}
