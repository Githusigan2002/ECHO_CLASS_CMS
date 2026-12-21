import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { SuperAdminLayout } from '../../../layouts/SuperAdminLayout';
import { resourceService, type ApiRecord } from '../../../services/resourceService';
import { apiClient, apiErrorMessage } from '../../../services/apiClient';
import { allPlatformRecords } from '../../../services/platformService';
import './platform.css';
import { MonitoringDashboard, RegistrationChart } from './MonitoringDashboard';
import { portalService, type ResourceSummary } from '../../../services/portalService';
import { usePortalRecords } from '../usePortalRecords';
import { AuditHistory } from '../../../components/auth/AuditHistory';

interface University extends ApiRecord {
  name: string; code: string; email: string; phone?: string; address?: string;
  country?: string; city?: string; website?: string; subscriptionPlan: string;
  maxStudents: number; status: string; createdAt?: string;
}
interface Announcement extends ApiRecord {
  title: string; message: string; priority: string; targetRoles: string[];
  universityId?: string | null; publishedAt?: string; expiresAt?: string;
}

function useRecords<T extends ApiRecord>(resource: string) {
  const [records, setRecords] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    allPlatformRecords<T>(resource).then(data => {
      if (active) { setRecords(data); setError(''); }
    }).catch(err => { if (active) setError(apiErrorMessage(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [resource, revision]);
  return { records, loading, error, refresh: () => { setLoading(true); setError(''); setRevision(r => r + 1); } };
}

const date = (value?: string) => value && !Number.isNaN(Date.parse(value)) ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not recorded';
function Badge({ children }: { children: ReactNode }) { return <span className={`platform-badge platform-${String(children).toLowerCase()}`}>{children}</span>; }
function Empty({ title, children }: { title: string; children: ReactNode }) { return <div className="platform-empty"><h3>{title}</h3><p>{children}</p></div>; }
function Notice({ error }: { error: string }) { return error ? <div role="alert" className="platform-error">{error}</div> : null; }
function Shell({ title, description, actions, children }: { title: string; description: string; actions?: ReactNode; children: ReactNode }) {
  return <SuperAdminLayout title={title}><div className="platform-page"><div className="platform-heading"><div><div className="platform-eyebrow">ECHO CLASS / PLATFORM OPERATIONS</div><h1>{title}</h1><p>{description}</p></div><div className="platform-actions">{actions}</div></div>{children}</div></SuperAdminLayout>;
}

export function LivePlatformOverview({ analytics = false }: { analytics?: boolean }) {
  return analytics ? <PlatformAnalyticsOverview /> : <MonitoringDashboard />;
}

function PlatformAnalyticsOverview() {
  const [summary, setSummary] = useState<ResourceSummary | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [loadedRevision, setLoadedRevision] = useState(-1);
  const loading = loadedRevision !== revision;
  useEffect(() => { let active = true; portalService.summary('universities').then(result => { if (active) { setSummary(result); setError(''); } }).catch(caught => { if (active) setError(apiErrorMessage(caught)); }).finally(() => { if (active) setLoadedRevision(revision); }); return () => { active = false; }; }, [revision]);
  const refresh = () => setRevision(value => value + 1);
  const universities = (summary?.preview || []) as University[];
  const total = summary?.total || 0;
  const [range, setRange] = useState(6);
  const activeCount = summary?.statuses.active || 0;
  const countries = Object.keys(summary?.countries || {}).length;
  const plans = ['starter', 'professional', 'enterprise'];
  return <Shell title="Platform analytics" description="Registration trends, subscription plans and institution coverage from saved records." actions={<><button onClick={refresh} disabled={loading}>Refresh</button><Link className="platform-primary" to="/super-admin/universities/register">Register university</Link></>}>
    <Notice error={error} />
    {loading ? <div className="platform-card platform-empty" role="status">Loading platform analytics...</div> : error ? <Empty title="Analytics unavailable">Use Refresh to try again. Metrics appear when the server responds.</Empty> : <>
      <div className="platform-stats">{[
        ['Universities', total, 'Registered institutions'],
        ['Active institutions', activeCount, total ? `${Math.round(activeCount / total * 100)}% of registered institutions` : 'No institutions registered'],
        ['Countries represented', countries, 'Based on provided institution locations'],
      ].map(([label, value, hint]) => <div className="platform-card" key={label}><span className="platform-muted">{label}</span><strong className="platform-number">{value}</strong><small>{hint}</small></div>)}</div>
      <div className="platform-columns"><section className="platform-card"><div className="sd-section-heading"><div><h2>Registration activity</h2><p>New institutions by month</p></div><select aria-label="Registration chart period" value={range} onChange={event => setRange(Number(event.target.value))}><option value={6}>Last 6 months</option><option value={12}>Last 12 months</option></select></div><RegistrationChart months={summary?.months || {}} range={range} /></section>
      <section className="platform-card"><h2>Subscription plans</h2><p className="platform-muted">Distribution across registered institutions</p>{plans.map(plan => {
        const count = summary?.plans[plan] || 0;
        return <div className="platform-distribution" key={plan}><div><span>{plan}</span><strong>{count}</strong></div><progress aria-label={`${plan} institutions`} value={count} max={total || 1} /></div>;
      })}<p className="platform-muted">Based on {total} saved institution{total === 1 ? '' : 's'}.</p></section></div>
      <section className="platform-card"><div className="platform-toolbar"><div><h2>Institution directory</h2><p className="platform-muted">Registered institutions and their current access status</p></div><Link className="platform-text-link" to="/super-admin/universities">Manage institutions →</Link></div><UniversityTable universities={universities} /></section>
    </>}
  </Shell>;
}

function UniversityTable({ universities }: { universities: University[] }) {
  if (!universities.length) return <Empty title="No institutions found">Register a university to get started, or adjust your filters.</Empty>;
  return <div className="platform-table-wrap"><table className="platform-table"><thead><tr><th>Institution</th><th>Location</th><th>Plan</th><th>Status</th><th>Registered</th><th><span className="platform-muted">Actions</span></th></tr></thead><tbody>{universities.map(u => <tr key={u._id}><td><Link to={`/super-admin/universities/${u._id}`}>{u.name}</Link><small>{u.code} · {u.email}</small></td><td>{[u.city, u.country].filter(Boolean).join(', ') || 'Not provided'}</td><td><Badge>{u.subscriptionPlan}</Badge></td><td><Badge>{u.status}</Badge></td><td>{date(u.createdAt)}</td><td><Link to={`/super-admin/universities/edit/${u._id}`}>Edit</Link></td></tr>)}</tbody></table></div>;
}

export function LiveUniversitiesPage() {
  const [params, setParams] = useSearchParams();
  const search = params.get('search') || '';
  const status = (params.get('filter') || '').toLowerCase();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const { items, pagination, loading, error, refresh } = usePortalRecords('universities', { page, limit: 10, search, ...(status ? { status } : {}), sort: params.get('sort') || 'createdAt' });
  const filtered = items as University[];
  const pages = Math.max(1, pagination.pages);
  const currentPage = page;
  const setPage = (value: number) => { const next = new URLSearchParams(params); next.set('page', String(value)); setParams(next); };
  const filter = (key: string, value: string) => { const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key); next.delete('page'); setParams(next); };
  return <Shell title="Universities" description="A central directory of your institutions and their platform access." actions={<><button onClick={refresh} disabled={loading}>Refresh</button><Link className="platform-primary" to="/super-admin/universities/register">Register university</Link></>}>
    <Notice error={error} /><section className="platform-card"><div className="platform-toolbar"><input aria-label="Search institutions" placeholder="Search by name, code, email or location" value={search} onChange={e => filter('search', e.target.value)} /><select aria-label="Filter by status" value={status} onChange={e => filter('filter', e.target.value)}><option value="">All statuses</option>{['active', 'pending', 'suspended', 'inactive'].map(s => <option key={s} value={s}>{s}</option>)}</select><select aria-label="Sort institutions" value={params.get('sort') || 'createdAt'} onChange={event => filter('sort', event.target.value)}><option value="createdAt">Newest first</option><option value="name">Name</option><option value="code">Code</option></select><span className="platform-muted">{loading || error ? '—' : `${pagination.total} institutions`}</span></div>
    {loading ? <Empty title="Loading institutions…">Fetching saved records.</Empty> : !error && <><UniversityTable universities={filtered} /><div className="platform-pagination"><button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous</button><span>Page {currentPage} of {pages}</span><button disabled={currentPage >= pages} onClick={() => setPage(currentPage + 1)}>Next</button></div></>}</section>
  </Shell>;
}

const emptyUniversity = { name: '', code: '', email: '', phone: '', address: '', country: '', city: '', website: '', subscriptionPlan: 'starter', maxStudents: 1000, status: 'pending' };
export function LiveUniversityForm() {
  const { id } = useParams();
  return <UniversityForm key={id || 'new'} id={id} />;
}
function UniversityForm({ id }: { id?: string }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(emptyUniversity);
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(!id);
  useEffect(() => {
    if (!id) return;
    let active = true;
    resourceService.get<University>('universities', id).then(u => {
      if (active) { setForm(Object.fromEntries(Object.entries(emptyUniversity).map(([key, fallback]) => [key, u[key] ?? fallback])) as typeof emptyUniversity); setLoaded(true); }
    }).catch(err => { if (active) setError(apiErrorMessage(err)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);
  const save = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setError('');
    const body = { ...form, name: form.name.trim(), code: form.code.trim().toUpperCase(), email: form.email.trim().toLowerCase() };
    if (!body.name || !body.code || !body.email) { setError('Name, code and email are required.'); setSaving(false); return; }
    try {
      const record = id ? await resourceService.update<University>('universities', id, body) : await resourceService.create<University>('universities', body);
      navigate(`/super-admin/universities/${record._id}`, { replace: true });
    } catch (err) { setError(apiErrorMessage(err)); } finally { setSaving(false); }
  };
  return <Shell title={id ? 'Edit university' : 'Register university'} description="Enter the institution’s details and configure its platform access." actions={<Link to="/super-admin/universities">Back to directory</Link>}><Notice error={error} />{loading ? <Empty title="Loading institution…">Fetching saved details.</Empty> : loaded && <form className="platform-card platform-form" onSubmit={save}><fieldset disabled={saving}><legend>Institution details</legend><div className="platform-form-grid">{[
    ['name', 'University name', 'text', true], ['code', 'Institution code', 'text', true], ['email', 'Contact email', 'email', true], ['phone', 'Phone number', 'tel', false], ['country', 'Country', 'text', false], ['city', 'City', 'text', false], ['address', 'Address', 'text', false], ['website', 'Website', 'url', false],
  ].map(([key, label, type, required]) => <label key={String(key)}>{label}<input required={Boolean(required)} type={String(type)} value={String(form[key as keyof typeof form])} onChange={e => setForm(f => ({ ...f, [String(key)]: e.target.value }))} /></label>)}<label>Subscription plan<select value={form.subscriptionPlan} onChange={e => setForm(f => ({ ...f, subscriptionPlan: e.target.value }))}>{['starter', 'professional', 'enterprise'].map(s => <option key={s}>{s}</option>)}</select></label><label>Student capacity<input type="number" min="1" step="1" required value={form.maxStudents} onChange={e => setForm(f => ({ ...f, maxStudents: Number(e.target.value) }))} /></label><label>Access status<select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>{['pending', 'active', 'suspended', 'inactive'].map(s => <option key={s}>{s}</option>)}</select></label></div></fieldset><div className="platform-actions"><button type="button" disabled={saving} onClick={() => navigate('/super-admin/universities')}>Cancel</button><button className="platform-primary" disabled={saving}>{saving ? 'Saving…' : id ? 'Save changes' : 'Register university'}</button></div></form>}</Shell>;
}

export function LiveUniversityDetail() {
  const { id } = useParams();
  const [record, setRecord] = useState<University | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [onboarding, setOnboarding] = useState<{ administrators: number; activeAdministrators: number; ready: boolean } | null>(null);
  const [onboardingError, setOnboardingError] = useState('');
  useEffect(() => { let active = true; if (id) apiClient.get(`/data/universities/${id}/onboarding`).then(result => { if (active) { setOnboarding(result.data.data); setOnboardingError(''); } }).catch(caught => { if (active) setOnboardingError(apiErrorMessage(caught)); }); return () => { active = false; }; }, [id, record?.status]);
  useEffect(() => { let active = true; if (id) resourceService.get<University>('universities', id).then(u => { if (active) setRecord(u); }).catch(err => { if (active) setError(apiErrorMessage(err)); }); return () => { active = false; }; }, [id]);
  const updateStatus = async (status: string) => {
    if (!id) return; setBusy(true); setError('');
    try { setRecord(await resourceService.update<University>('universities', id, { status })); } catch (err) { setError(apiErrorMessage(err)); } finally { setBusy(false); }
  };
  return <Shell title={record?.name || 'University details'} description="Institution profile and platform access." actions={<><Link to="/super-admin/universities">Back to directory</Link>{record && <Link className="platform-primary" to={`/super-admin/universities/edit/${id}`}>Edit institution</Link>}</>}><Notice error={error} /><Notice error={onboardingError} />{record && <section className="platform-card"><h2>Onboarding progress</h2><ol><li>Institution saved: {record.code}</li><li>{onboarding ? `${onboarding.administrators} administrator(s) assigned; ${onboarding.activeAdministrators} active` : 'Checking administrator assignment...'}</li><li>Institution access: {record.status}</li></ol><p>{onboarding?.ready ? 'Ready for administrator sign-in.' : 'Onboarding is incomplete until an active administrator is assigned and institution access is active.'}</p><Link className="platform-primary" to={`/super-admin/administrators?universityId=${id}${onboarding?.administrators ? '' : '&create=1'}`}>{onboarding?.administrators ? 'Manage assigned administrators' : 'Assign university administrator'}</Link></section>}{record ? <section className="platform-card"><div className="platform-toolbar"><h2>{record.code}</h2><Badge>{record.status}</Badge></div><dl className="platform-details">{[['Contact email', record.email], ['Phone', record.phone], ['Address', record.address], ['City', record.city], ['Country', record.country], ['Website', record.website], ['Plan', record.subscriptionPlan], ['Student capacity', record.maxStudents], ['Registered', date(record.createdAt)]].map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value || 'Not provided'}</dd></div>)}</dl><div className="platform-actions">{record.status !== 'active' && <button className="platform-primary" disabled={busy} onClick={() => void updateStatus('active')}>{busy ? 'Updating…' : record.status === 'pending' ? 'Approve registration' : 'Activate institution'}</button>}{record.status === 'active' && <button disabled={busy} onClick={() => void updateStatus('suspended')}>{busy ? 'Updating…' : 'Suspend institution'}</button>}</div></section> : !error && <Empty title="Loading institution…">Fetching saved details.</Empty>}</Shell>;
}

const emptyAnnouncement = { title: '', message: '', priority: 'normal', targetRole: 'all', expiresAt: '' };
export function LiveAnnouncementsPage() {
  const { records, loading, error, refresh } = useRecords<Announcement>('announcements');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Announcement | 'new' | null>(null);
  const [form, setForm] = useState(emptyAnnouncement);
  const [busy, setBusy] = useState(false);
  const [mutationError, setMutationError] = useState('');
  const [success, setSuccess] = useState('');
  const [deleting, setDeleting] = useState<Announcement | null>(null);
  const open = (record: Announcement | 'new') => { setEditing(record); setMutationError(''); setSuccess(''); setForm(record === 'new' ? emptyAnnouncement : { title: record.title, message: record.message, priority: record.priority, targetRole: record.targetRoles?.join(',') || 'all', expiresAt: record.expiresAt?.slice(0, 10) || '' }); };
  const save = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setMutationError('');
    try {
      const body = { title: form.title.trim(), message: form.message.trim(), priority: form.priority, targetRoles: form.targetRole.split(','), expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59Z`).toISOString() : null };
      if (!body.title || !body.message) throw new Error('Title and message are required.');
      if (editing && editing !== 'new') await resourceService.update('announcements', editing._id, body);
      else await resourceService.create('announcements', body);
      setEditing(null); setSuccess('Announcement saved.'); refresh();
    } catch (err) { setMutationError(apiErrorMessage(err)); } finally { setBusy(false); }
  };
  const remove = async () => { if (!deleting) return; setBusy(true); setMutationError(''); try { await resourceService.remove('announcements', deleting._id); setDeleting(null); setSuccess('Announcement deleted.'); refresh(); } catch (err) { setMutationError(apiErrorMessage(err)); } finally { setBusy(false); } };
  // Tenant announcements belong to university administrators. This page manages platform notices.
  const platformRecords = records.filter(a => !a.universityId);
  const filtered = platformRecords.filter(a => `${a.title} ${a.message}`.toLowerCase().includes(search.toLowerCase()));
  return <Shell title="Platform announcements" description="Publish platform notices for all institutions or a selected audience role." actions={<><button onClick={refresh} disabled={loading || busy}>Refresh</button><button className="platform-primary" disabled={busy} onClick={() => open('new')}>New announcement</button></>}><Notice error={error} /><Notice error={mutationError} />{success && <div role="status" className="platform-success">{success}</div>}
    {editing && <form className="platform-card platform-form" onSubmit={save}><h2>{editing === 'new' ? 'New announcement' : 'Edit announcement'}</h2><fieldset disabled={busy}><label>Title<input required maxLength={200} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} /></label><label>Message<textarea required rows={5} value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))} /></label><div className="platform-form-grid"><label>Audience<select value={form.targetRole} onChange={e => setForm(f => ({ ...f, targetRole: e.target.value }))}>{!['all', 'university_admin', 'lecturer', 'student'].includes(form.targetRole) && <option value={form.targetRole}>Existing audience ({form.targetRole})</option>}<option value="all">Everyone</option><option value="university_admin">University administrators</option><option value="lecturer">Lecturers</option><option value="student">Students</option></select></label><label>Priority<select value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}>{['low', 'normal', 'high', 'urgent'].map(p => <option key={p}>{p}</option>)}</select></label><label>Expires on (optional, UTC)<input type="date" value={form.expiresAt} onChange={e => setForm(f => ({ ...f, expiresAt: e.target.value }))} /></label></div></fieldset><div className="platform-actions"><button type="button" disabled={busy} onClick={() => setEditing(null)}>Cancel</button><button disabled={busy} className="platform-primary">{busy ? 'Saving…' : editing === 'new' ? 'Publish announcement' : 'Save changes'}</button></div></form>}
    {deleting && <section className="platform-card" role="alertdialog" aria-label="Confirm announcement deletion"><h2>Delete “{deleting.title}”?</h2><p>This permanently removes the announcement.</p><div className="platform-actions"><button disabled={busy} onClick={() => setDeleting(null)}>Cancel</button><button disabled={busy} onClick={() => void remove()}>{busy ? 'Deleting…' : 'Delete announcement'}</button></div></section>}
    <section className="platform-card"><div className="platform-toolbar"><input aria-label="Search announcements" placeholder="Search announcements" value={search} onChange={e => setSearch(e.target.value)} /><span className="platform-muted">{loading || error ? '—' : `${filtered.length} notices`}</span></div>{loading ? <Empty title="Loading announcements…">Fetching platform notices.</Empty> : !error && (filtered.length ? filtered.map(a => <article key={a._id} className="platform-announcement"><div className="platform-toolbar"><h2>{a.title}</h2><Badge>{a.priority}</Badge><Badge>{a.expiresAt && new Date(a.expiresAt) < new Date() ? 'expired' : a.publishedAt && new Date(a.publishedAt) > new Date() ? 'scheduled' : 'published'}</Badge></div><p className="platform-message">{a.message}</p><small>Published {date(a.publishedAt)} · Audience: {a.targetRoles?.join(', ').replaceAll('_', ' ') || 'Not recorded'}{a.expiresAt ? ` · Expires ${date(a.expiresAt)}` : ''}</small><div className="platform-actions"><button disabled={busy} onClick={() => open(a)}>Edit</button><button disabled={busy} onClick={() => { setDeleting(a); setMutationError(''); }}>Delete</button></div></article>) : <Empty title="No announcements found">Publish a notice to keep your institutions informed.</Empty>)}</section>
  </Shell>;
}

export function LiveAuditPage() {
  return <Shell title="Audit logs" description="Administrative activity and security history."><AuditHistory /></Shell>;
}
