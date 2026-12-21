import { useEffect, useState } from 'react';
import { Alert } from '@mui/material';
import { Users, GraduationCap, Layers, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AcademicPortalLayout } from '../../layouts/AcademicPortalLayout';
import { portalService, type ResourceSummary } from '../../services/portalService';
import { apiClient, apiErrorMessage } from '../../services/apiClient';
import type { ApiRecord } from '../../services/resourceService';
import { recordLabel } from './portalUtils';

const resources = ['students', 'lecturers', 'classes', 'announcements', 'timetables'];
const metrics = [
  { resource: 'students', label: 'Total students', path: 'students', icon: Users },
  { resource: 'lecturers', label: 'Teaching staff', path: 'lecturers', icon: GraduationCap },
  { resource: 'classes', label: 'Academic classes', path: 'classes', icon: Layers },
];

function EnrollmentChart({ summary }: { summary: ResourceSummary }) {
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    return { date, label: date.toLocaleDateString(undefined, { month: 'short', year: '2-digit' }), count: 0 };
  });
  for (const month of months) month.count = summary.months[`${month.date.getFullYear()}-${String(month.date.getMonth() + 1).padStart(2, '0')}`] || 0;
  if (summary.total === summary.undated) return <div className="platform-empty">No enrollment dates recorded. Add enrollment dates to student profiles to see the trend.</div>;
  const max = Math.max(4, ...months.map(m => m.count));
  const top = Math.ceil(max / 4) * 4;
  const points = months.map((month, i) => ({ x: 48 + i * 122, y: 210 - month.count / top * 176, ...month }));
  const line = points.map((point, i) => {
    if (!i) return `M ${point.x} ${point.y}`;
    const previous = points[i - 1];
    const middle = (previous.x + point.x) / 2;
    return `C ${middle} ${previous.y}, ${middle} ${point.y}, ${point.x} ${point.y}`;
  }).join(' ');
  const description = months.map(m => `${m.label}: ${m.count}`).join(', ');
  return <>
    <svg className="ua-enrollment-chart" viewBox="0 0 704 252" role="img" aria-labelledby="ua-enrollment-title ua-enrollment-desc">
      <title id="ua-enrollment-title">Student enrollments in the last six months</title>
      <desc id="ua-enrollment-desc">{description}</desc>
      <defs><linearGradient id="ua-enrollment-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#30D158" stopOpacity=".24" /><stop offset="100%" stopColor="#30D158" stopOpacity="0" /></linearGradient></defs>
      {Array.from({ length: 5 }, (_, i) => <g key={i}><line x1="48" x2="658" y1={34 + i * 44} y2={34 + i * 44} stroke="#2C2C2E" /><text className="ua-chart-label" x="32" y={38 + i * 44} textAnchor="end">{top - top / 4 * i}</text></g>)}
      <path d={`${line} L 658 210 L 48 210 Z`} fill="url(#ua-enrollment-fill)" />
      <path d={line} fill="none" stroke="#00E5FF" strokeWidth="2" strokeLinejoin="round" />
      {points.map(point => <g key={point.label}><circle cx={point.x} cy={point.y} r="4" fill="#00E5FF"><title>{point.label}: {point.count} enrollments</title></circle><text className="ua-chart-label" x={point.x} y="240" textAnchor="middle">{point.label}</text></g>)}
    </svg>
    <p className="platform-muted">Based on recorded enrollment dates (UTC). {summary.undated > 0 && `${summary.undated} profiles have no valid enrollment date.`}</p>
  </>;
}

export function UniversityAdminDashboard() {
  const [data, setData] = useState<Record<string, ApiRecord[]>>({});
  const [summaries, setSummaries] = useState<Record<string, ResourceSummary>>({});
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [caseSummary, setCaseSummary] = useState<{ canReadCases: boolean; openReports: number | null } | null>(null);
  useEffect(() => {
    let active = true;
    Promise.allSettled([...resources.map(resource => portalService.summary(resource)), apiClient.get<{ data: { canReadCases: boolean; openReports: number | null } }>('/security/case-summary').then(result => result.data.data)]).then(results => {
      if (!active) return;
      const next: Record<string, ApiRecord[]> = {};
      const totals: Record<string, ResourceSummary> = {};
      const failures: string[] = [];
      results.forEach((result, index) => {
        if (index === resources.length) {
          if (result.status === 'fulfilled') setCaseSummary(result.value as { canReadCases: boolean; openReports: number | null });
          else { setCaseSummary(null); failures.push(`Welfare summary: ${apiErrorMessage(result.reason)}`); }
        } else if (result.status === 'fulfilled') { const summary = result.value as ResourceSummary; next[resources[index]] = summary.preview; totals[resources[index]] = summary; }
        else failures.push(`${resources[index]}: ${apiErrorMessage(result.reason)}`);
      });
      setData(next); setSummaries(totals); setErrors(failures); setLoading(false);
    });
    return () => { active = false; };
  }, [revision]);
  const announcements = [...(data.announcements || [])].sort((a, b) => Date.parse(String(b.createdAt)) - Date.parse(String(a.createdAt))).slice(0, 4);
  return <AcademicPortalLayout portal="admin" title="University overview"><div className="platform-page">
    <div className="platform-heading"><div><div className="platform-eyebrow">UNIVERSITY ADMINISTRATION</div><h1>University overview</h1><p>People, academic activity and reports across your institution.</p></div><button className="platform-actions" disabled={loading} onClick={() => { setLoading(true); setRevision(r => r + 1); }}><RefreshCw size={16} />{loading ? 'Refreshing...' : 'Refresh data'}</button></div>
    {errors.length > 0 && <Alert severity="error">Some data could not load. {errors.join(' · ')}</Alert>}
    <div className="ua-dashboard-kpis">{metrics.map(({ resource, label, path, icon: Icon }) => <Link to={`/admin/${path}`} className="platform-card ua-kpi" key={resource}><div><span>{label}</span><Icon size={20} /></div><strong className="platform-number">{loading ? '…' : summaries[resource]?.total ?? '—'}</strong><small>{data[resource] ? 'View directory →' : loading ? 'Loading records' : 'Data unavailable'}</small></Link>)}</div>
    <div className="ua-dashboard-grid">
      <section className="platform-card ua-chart-card"><div className="ua-section-heading"><div><h2>Enrollment activity</h2><p>New student enrollments over the last six months</p></div><span className="ua-chart-legend"><i />Students</span></div>{loading ? <div className="platform-empty" role="status">Loading enrollment data...</div> : summaries.students ? <EnrollmentChart summary={summaries.students} /> : <div className="platform-empty">Enrollment data unavailable.</div>}</section>
      <section className="platform-card ua-alert-card"><div className="ua-section-heading"><div><h2>Welfare reports</h2><p>Confidential case access</p></div></div>{loading ? <p role="status">Loading permitted summary…</p> : !caseSummary ? <p>Welfare summary unavailable.</p> : caseSummary.canReadCases ? <><strong className="platform-number">{caseSummary.openReports}</strong><p>Reports awaiting review or resolution</p><Link className="platform-text-link" to="/admin/harassment">Open assigned case access →</Link></> : <p>Case information is restricted to designated handlers. Contact your platform administrator for an explicit handler grant.</p>}</section>
    </div>
    <div className="platform-columns ua-dashboard-lower">
      <section className="platform-card"><div className="ua-section-heading"><h2>Teaching schedule</h2><Link to="/admin/timetable">View timetable →</Link></div>{loading ? <p role="status">Loading schedule...</p> : !data.timetables ? <p>Schedule unavailable.</p> : !data.timetables.length ? <p>No teaching sessions have been scheduled.</p> : data.timetables.slice(0, 5).map(item => <Link className="platform-list-row" to="/admin/timetable" key={item._id}><div><strong>{recordLabel(item.subjectId)}</strong><small>{recordLabel(item.classId)}</small></div><small>{String(item.day || '')}<br />{String(item.startTime || '')}–{String(item.endTime || '')}</small></Link>)}</section>
      <section className="platform-card"><div className="ua-section-heading"><h2>Latest announcements</h2><Link to="/admin/announcements">View all →</Link></div>{loading ? <p role="status">Loading announcements...</p> : !data.announcements ? <p>Announcements unavailable.</p> : !announcements.length ? <p>No announcements have been published.</p> : announcements.map(item => <Link className="platform-list-row" to="/admin/announcements" key={item._id}><div><strong>{String(item.title || 'Announcement')}</strong><small>{String(item.message || '').slice(0, 140)}</small></div></Link>)}</section>
    </div>
  </div></AcademicPortalLayout>;
}
