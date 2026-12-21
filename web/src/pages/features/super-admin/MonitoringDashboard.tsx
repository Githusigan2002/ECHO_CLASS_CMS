import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, Building2, CheckCheck, Clock3, Plus, RefreshCw, TriangleAlert } from 'lucide-react';
import { SuperAdminLayout } from '../../../layouts/SuperAdminLayout';
import { apiErrorMessage } from '../../../services/apiClient';
import { portalService, type ResourceSummary } from '../../../services/portalService';
import type { ApiRecord } from '../../../services/resourceService';
import './monitoringDashboard.css';

interface Institution extends ApiRecord {
  name: string;
  code: string;
  email: string;
  status: string;
  subscriptionPlan?: string;
  createdAt?: string;
}

const formatDate = (value?: string) => value && !Number.isNaN(Date.parse(value))
  ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  : 'Not recorded';

export function RegistrationChart({ months: counts, range }: { months: Record<string, number>; range: number }) {
  const today = new Date();
  const months = Array.from({ length: range }, (_, index) => {
    const start = new Date(today.getFullYear(), today.getMonth() - range + 1 + index, 1);
    return {
      label: start.toLocaleDateString(undefined, { month: 'short', year: '2-digit' }),
      count: counts[`${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`] || 0,
    };
  });
  const maximum = Math.max(4, ...months.map(month => month.count));
  const top = Math.ceil(maximum / 4) * 4;
  const points = months.map((month, index) => ({ x: 48 + index * (680 / (range - 1)), y: 222 - month.count / top * 180 }));
  let curve = `M ${points[0].x} ${points[0].y}`;
  points.slice(1).forEach((point, index) => {
    const previous = points[index];
    const middle = (previous.x + point.x) / 2;
    curve += ` C ${middle} ${previous.y}, ${middle} ${point.y}, ${point.x} ${point.y}`;
  });
  const total = months.reduce((sum, month) => sum + month.count, 0);
  return <>
    <div className="sd-chart-summary"><strong>{total.toLocaleString()}</strong><span>registrations in the last {range} calendar months</span></div>
    <div className="sd-chart"><svg viewBox="0 0 760 270" role="img" aria-labelledby="sd-chart-title sd-chart-description">
      <title id="sd-chart-title">Monthly university registrations</title>
      <desc id="sd-chart-description">{months.map(month => `${month.label}: ${month.count}`).join('; ')}</desc>
      <defs><linearGradient id="sd-registration-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#00E5FF" stopOpacity=".28" /><stop offset="100%" stopColor="#30D158" stopOpacity=".02" /></linearGradient></defs>
      {Array.from({ length: 5 }, (_, index) => {
        const y = 42 + index * 45;
        return <g key={index}><line x1="48" x2="728" y1={y} y2={y} stroke="#2C2C2E" strokeWidth="1" /><text x="32" y={y + 4} textAnchor="end" fill="#98989D" fontSize="11">{top - index * top / 4}</text></g>;
      })}
      <path d={`${curve} L 728 222 L 48 222 Z`} fill="url(#sd-registration-fill)" />
      <path d={curve} fill="none" stroke="#00E5FF" strokeWidth="2" />
      {points.map((point, index) => <g key={months[index].label}><circle cx={point.x} cy={point.y} r="4" fill="#121212" stroke="#00E5FF" strokeWidth="2"><title>{months[index].label}: {months[index].count} registrations</title></circle><text x={point.x} y="252" textAnchor="middle" fill="#98989D" fontSize={range === 12 ? '9' : '11'}>{months[index].label}</text></g>)}
    </svg></div>
    <div className="sd-chart-footer"><span><i />New universities</span><span>Source: saved registration dates (UTC)</span></div>
  </>;
}

export function MonitoringDashboard() {
  const [summary, setSummary] = useState<ResourceSummary | null>(null);
  const institutions = (summary?.preview || []) as Institution[];
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState<Date | null>(null);
  const [revision, setRevision] = useState(0);
  const [range, setRange] = useState(6);
  useEffect(() => {
    let active = true;
    portalService.summary('universities').then(records => {
      if (active) { setSummary(records); setUpdated(new Date()); setError(''); }
    }).catch(caught => { if (active) setError(apiErrorMessage(caught)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision]);
  const active = summary?.statuses.active || 0;
  const pending = summary?.statuses.pending || 0;
  const suspended = summary?.statuses.suspended || 0;
  const alerts = (summary?.attention || []) as Institution[];
  const alertCount = pending + suspended;
  const total = summary?.total || 0;
  const available = !loading && !error;
  const metrics = [
    { label: 'Total universities', value: total, icon: Building2, detail: 'Registered institutions', tone: 'cyan', path: '/super-admin/universities' },
    { label: 'Active institutions', value: active, icon: Activity, detail: total ? `${Math.round(active / total * 100)}% of registered institutions` : 'No institutions registered', tone: 'green', path: '/super-admin/universities?filter=active' },
    { label: 'Pending review', value: pending, icon: Clock3, detail: pending ? 'Registrations awaiting approval' : 'No registrations awaiting review', tone: pending ? 'red' : 'cyan', path: '/super-admin/universities?filter=pending' },
  ];
  return <SuperAdminLayout title="Platform dashboard"><div className="sd-dashboard" aria-busy={loading}>
    <div className="sd-heading"><div><div className="sd-eyebrow">ECHO CLASS / PLATFORM CONTROL</div><h1>Platform dashboard</h1><p>Institution activity, registration trends and actions that need your attention.</p></div><div className="sd-actions"><button disabled={loading} onClick={() => { setLoading(true); setError(''); setRevision(value => value + 1); }}><RefreshCw size={15} className={loading ? 'sd-spinning' : ''} />{loading ? 'Refreshing' : 'Refresh'}</button><Link className="sd-primary" to="/super-admin/universities/register"><Plus size={16} />Register university</Link></div></div>
    <div className="sd-sync" role="status"><span className={`sd-sync-dot ${available ? 'ready' : ''}`} />{loading ? 'Fetching platform records…' : error ? 'Data connection unavailable' : `Updated ${updated?.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`}<span>University operations</span></div>
    {error && <div className="sd-alert sd-request-error" role="alert"><TriangleAlert size={19} /><div><strong>Unable to load platform data</strong><p>{error}</p></div></div>}
    <div className="sd-grid">
      {metrics.map(metric => <Link key={metric.label} to={metric.path} className={`sd-card sd-kpi sd-${metric.tone}`}><div className="sd-kpi-label"><span>{metric.label}</span><metric.icon size={20} /></div><strong className="sd-metric">{available ? metric.value.toLocaleString() : '—'}</strong><div className="sd-kpi-detail">{available ? metric.detail : loading ? 'Loading saved records…' : 'Data unavailable'}<ArrowRight size={15} /></div></Link>)}
      <section className="sd-card sd-trend"><div className="sd-section-heading"><div><h2>Registration activity</h2><p>New institutions by month</p></div><select aria-label="Registration chart period" value={range} onChange={event => setRange(Number(event.target.value))}><option value={6}>Last 6 months</option><option value={12}>Last 12 months</option></select></div>{available ? <RegistrationChart months={summary?.months || {}} range={range} /> : <div className="sd-empty sd-chart-placeholder" role="status">{loading ? 'Loading registration activity…' : 'Registration activity is unavailable.'}</div>}</section>
      <section className="sd-card sd-alert-panel"><div className="sd-section-heading"><div><h2>Attention required</h2><p>Registration and access alerts</p></div><span className={`sd-alert-count ${available && alertCount ? 'has-alerts' : ''}`}>{available ? alertCount : '—'}</span></div>{available ? alertCount ? <div className="sd-alert-list">{alerts.slice(0, 4).map(institution => <Link className="sd-alert" key={institution._id} to={`/super-admin/universities/${institution._id}`}><TriangleAlert size={17} /><div><strong>{institution.name}</strong><p>{institution.status === 'pending' ? 'Registration awaiting approval' : 'Institution access suspended'}</p><span>Review institution <ArrowRight size={12} /></span></div></Link>)}{alertCount > 4 && <Link className="sd-text-link" to="/super-admin/universities">View all institutions <ArrowRight size={14} /></Link>}</div> : <div className="sd-empty sd-clear"><CheckCheck size={28} /><strong>No actions pending</strong><p>No pending registrations or suspended institutions.</p></div> : <div className="sd-empty" role="status">{loading ? 'Checking institution records…' : 'Alerts are unavailable.'}</div>}</section>
      <section className="sd-card sd-directory"><div className="sd-section-heading"><div><h2>Recent institutions</h2><p>The latest university registrations</p></div><Link className="sd-text-link" to="/super-admin/universities">View directory <ArrowRight size={15} /></Link></div>{available ? total ? <div className="sd-table-wrap"><table><thead><tr><th scope="col">Institution</th><th scope="col">Plan</th><th scope="col">Status</th><th scope="col">Registered</th><th scope="col">Action</th></tr></thead><tbody>{institutions.slice(0, 5).map(institution => <tr key={institution._id}><td><div className="sd-institution"><span>{institution.code?.slice(0, 3) || 'UNI'}</span><div><Link to={`/super-admin/universities/${institution._id}`}>{institution.name}</Link><small>{institution.email}</small></div></div></td><td className="sd-capitalize">{institution.subscriptionPlan || 'Not recorded'}</td><td><span className={`sd-status sd-status-${institution.status}`}><i />{institution.status}</span></td><td className="sd-date">{formatDate(institution.createdAt)}</td><td><Link className="sd-review" to={`/super-admin/universities/${institution._id}`} aria-label={`View ${institution.name}`}>View <ArrowRight size={14} /></Link></td></tr>)}</tbody></table></div> : <div className="sd-empty"><Building2 size={26} /><strong>No institutions registered</strong><p>Register your first university to start monitoring platform activity.</p><Link className="sd-text-link" to="/super-admin/universities/register">Register university <ArrowRight size={14} /></Link></div> : <div className="sd-empty" role="status">{loading ? 'Loading recent institutions…' : 'Institution records are unavailable.'}</div>}</section>
    </div><footer className="sd-footer"><span>Platform operations · ECHO CLASS</span><Link to="/super-admin/administrators">Manage administrator accounts <ArrowRight size={13} /></Link></footer>
  </div></SuperAdminLayout>;
}
