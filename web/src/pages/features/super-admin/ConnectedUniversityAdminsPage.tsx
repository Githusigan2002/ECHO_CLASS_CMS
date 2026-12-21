import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import { SuperAdminLayout } from '../../../layouts/SuperAdminLayout';
import { apiClient, apiErrorMessage, apiFieldErrors } from '../../../services/apiClient';
import { getSession } from '../../../services/authService';
import type { ApiRecord, PageResult } from '../../../services/resourceService';
import { AcademicRelationField } from '../AcademicRelationField';
import { recordId } from '../portalConfig';
import { recordLabel } from '../portalUtils';

type Admin = ApiRecord & { name: string; firstName: string; lastName: string; email: string; status: string; universityId?: unknown };
const blank = { firstName: '', lastName: '', email: '', password: '', universityId: '', status: 'active' };

export function ConnectedUniversityAdminsPage() {
  const [params, setParams] = useSearchParams();
  const platform = params.get('tab') === 'platform';
  const type = platform ? 'super-admins' : 'university-admins';
  const search = params.get('search') || '';
  const universityId = params.get('universityId') || '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [records, setRecords] = useState<Admin[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [loadedQuery, setLoadedQuery] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [revision, setRevision] = useState(0);
  const [grants, setGrants] = useState<Record<string, boolean>>({});
  const [editor, setEditor] = useState<Admin | 'new' | null>(() => params.get('create') === '1' ? 'new' : null);
  const [form, setForm] = useState(() => ({ ...blank, universityId }));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Admin | null>(null);
  const [handoff, setHandoff] = useState<{ email: string; password: string } | null>(null);
  const key = JSON.stringify({ type, search, universityId: platform ? undefined : universityId || undefined, page, revision });
  const loading = loadedQuery !== key;
  useEffect(() => {
    let active = true;
    const query = JSON.parse(key);
    apiClient.get<PageResult<Admin>>(`/people/${query.type}`, { params: { page: query.page, limit: 10, search: query.search, universityId: query.universityId } }).then(async result => {
      const ids = result.data.data.map(record => record._id);
      const grantResult = !platform && ids.length ? await apiClient.get<{ data: { userId: string; active: boolean }[] }>('/security/case-handlers', { params: { userIds: ids.join(',') } }) : null;
      if (active) { setRecords(result.data.data); setTotal(result.data.pagination.total); setPages(result.data.pagination.pages); setGrants(Object.fromEntries((grantResult?.data.data || []).map(grant => [grant.userId, grant.active]))); setError(''); }
    }).catch(caught => { if (active) { setRecords([]); setError(apiErrorMessage(caught)); } }).finally(() => { if (active) setLoadedQuery(key); });
    return () => { active = false; };
  }, [key, platform]);
  const filter = (name: string, value: string) => { const next = new URLSearchParams(params); next.delete('page'); next.delete('create'); if (value) next.set(name, value); else next.delete(name); setParams(next); };
  const setPage = (value: number) => { const next = new URLSearchParams(params); next.set('page', String(value)); setParams(next); };
  const refresh = () => setRevision(value => value + 1);
  const open = (record: Admin | 'new') => {
    setEditor(record); setFormError(''); setFieldErrors({});
    setForm(record === 'new' ? { ...blank, universityId } : { firstName: record.firstName, lastName: record.lastName, email: record.email, password: '', universityId: recordId(record.universityId), status: record.status });
  };
  const save = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setFormError(''); setFieldErrors({});
    try {
      const payload = { firstName: form.firstName.trim(), lastName: form.lastName.trim(), email: form.email.trim(), ...(form.password ? { password: form.password } : {}), ...(!platform ? { universityId: form.universityId, status: form.status } : {}) };
      if (editor === 'new') await apiClient.post(`/people/${type}`, payload);
      else if (editor) await apiClient.patch(`/people/${type}/${editor._id}`, payload);
      if (editor === 'new') setHandoff({ email: form.email, password: form.password });
      setForm(blank); setEditor(null); setSuccess('Administrator account saved.'); refresh();
    } catch (caught) { setFormError(apiErrorMessage(caught)); setFieldErrors(apiFieldErrors(caught)); } finally { setBusy(false); }
  };
  const act = async (operation: () => Promise<unknown>, message: string) => {
    setBusy(true); setError('');
    try { await operation(); setSuccess(message); setDeleting(null); refresh(); } catch (caught) { setError(apiErrorMessage(caught)); } finally { setBusy(false); }
  };
  return <SuperAdminLayout title="Platform Administrators"><div className="platform-page">
    <div className="platform-heading"><div><div className="platform-eyebrow">PLATFORM / ACCOUNT OWNERS</div><h1>Platform &amp; University Administrators</h1><p>Provision account owners and control university access.</p></div><div className="platform-actions"><Button onClick={refresh}>Refresh</Button><Button variant="contained" onClick={() => open('new')}>{platform ? 'Add Super Admin' : 'Add University Admin'}</Button></div></div>
    <div className="platform-actions"><Button onClick={() => filter('tab', '')} variant={!platform ? 'contained' : 'text'}>University Admins</Button><Button onClick={() => filter('tab', 'platform')} variant={platform ? 'contained' : 'text'}>Super Admins</Button></div>
    {error && <Alert severity="error">{error}</Alert>}{success && <Alert severity="success" onClose={() => setSuccess('')}>{success}</Alert>}
    <section className="platform-card"><div className="platform-toolbar"><input aria-label="Search administrators" placeholder="Search by name or email" value={search} onChange={event => filter('search', event.target.value)} />{universityId && !platform && <Button onClick={() => filter('universityId', '')}>Clear university filter</Button>}<span>{loading ? 'Loading...' : `${total} matching administrators`}</span></div>
      {loading ? <p role="status">Loading administrators...</p> : !error && <><div className="platform-table-wrap"><table className="platform-table"><thead><tr><th>Administrator</th>{!platform && <th>Assigned university</th>}<th>Status</th><th>Actions</th></tr></thead><tbody>{records.map(admin => <tr key={admin._id}><td>{admin.name}<small>{admin.email}</small></td>{!platform && <td>{recordLabel(admin.universityId)}</td>}<td>{admin.status}</td><td><div className="platform-actions"><Button disabled={busy} onClick={() => open(admin)}>Edit</Button>{admin.status === 'active' ? <Button disabled={busy || admin._id === getSession()?.id} onClick={() => setDeleting(admin)}>Deactivate</Button> : <Button disabled={busy} onClick={() => void act(() => apiClient.patch(`/people/${type}/${admin._id}/reactivate`), 'Administrator reactivated.')}>Reactivate</Button>}{!platform && <Button disabled={busy || admin.status !== 'active'} onClick={() => void act(() => apiClient.patch(`/security/case-handlers/${admin._id}`, { active: !grants[admin._id] }), grants[admin._id] ? 'Case-handler access revoked.' : 'Case-handler access granted.')}>{grants[admin._id] ? 'Revoke case access' : 'Grant case access'}</Button>}</div></td></tr>)}</tbody></table></div>{!records.length && <p>No administrators found.</p>}<div className="platform-pagination"><Button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><span>Page {page} of {Math.max(1, pages)}</span><Button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>{page > pages && <Button onClick={() => setPage(1)}>First page</Button>}</div></>}
    </section>
    <Dialog open={Boolean(editor)} onClose={() => !busy && setEditor(null)} maxWidth="sm" fullWidth><DialogTitle>{editor === 'new' ? 'Create' : 'Edit'} {platform ? 'platform' : 'university'} administrator</DialogTitle><DialogContent><form id="administrator-form" onSubmit={save}>{formError && <Alert severity="error">{formError}</Alert>}<fieldset disabled={busy} style={{ border: 0, padding: 0 }}><div className="academic-modal-form">{(['firstName', 'lastName', 'email', 'password'] as const).map(field => <TextField key={field} fullWidth margin="normal" label={{ firstName: 'First name', lastName: 'Last name', email: 'Email', password: editor === 'new' ? 'Initial password' : 'New password (leave blank to keep)' }[field]} type={field === 'password' ? 'password' : field === 'email' ? 'email' : 'text'} required={field !== 'password' || editor === 'new'} value={form[field]} onChange={event => setForm(old => ({ ...old, [field]: event.target.value }))} error={Boolean(fieldErrors[field])} helperText={fieldErrors[field]} slotProps={{ htmlInput: { minLength: field === 'password' ? 8 : undefined } }} />)}{!platform && (editor === 'new' ? <AcademicRelationField field={{ key: 'universityId', label: 'University', relation: 'universities', required: true }} form={form} onChange={value => setForm(old => ({ ...old, universityId: value }))} error={fieldErrors.universityId} /> : <p>University assignment is retained. Reassignment requires a reviewed migration.</p>)}{!platform && <TextField select fullWidth margin="normal" label="Account status" value={form.status} onChange={event => setForm(old => ({ ...old, status: event.target.value }))}>{['active', 'inactive'].map(status => <MenuItem key={status} value={status}>{status}</MenuItem>)}</TextField>}</div></fieldset></form></DialogContent><DialogActions><Button disabled={busy} onClick={() => setEditor(null)}>Cancel</Button><Button disabled={busy} variant="contained" type="submit" form="administrator-form">{busy ? 'Saving...' : 'Save account'}</Button></DialogActions></Dialog>
    <Dialog open={Boolean(handoff)} onClose={() => setHandoff(null)}><DialogTitle>Initial sign-in credentials</DialogTitle><DialogContent><Alert severity="success">Account created. Share these credentials privately and verify the account owner's first sign-in.</Alert><p>Email: {handoff?.email}</p><p>Initial password: {handoff?.password}</p><p>These credentials are cleared when this view closes.</p></DialogContent><DialogActions><Button onClick={() => setHandoff(null)}>Clear credentials</Button></DialogActions></Dialog>
    <Dialog open={Boolean(deleting)} onClose={() => !busy && setDeleting(null)}><DialogTitle>Deactivate administrator?</DialogTitle><DialogContent><p>Access is revoked and history retained. The last active administrator cannot be deactivated.</p>{error && <Alert severity="error">{error}</Alert>}</DialogContent><DialogActions><Button disabled={busy} onClick={() => setDeleting(null)}>Cancel</Button><Button disabled={busy} color="error" onClick={() => deleting && void act(() => apiClient.delete(`/people/${type}/${deleting._id}`), 'Administrator deactivated.')}>Deactivate</Button></DialogActions></Dialog>
  </div></SuperAdminLayout>;
}
