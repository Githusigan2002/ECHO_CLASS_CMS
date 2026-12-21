import { useEffect, useId, useState } from 'react';
import { Alert } from '@mui/material';
import { ArrowUpRight, Bell, CalendarDays, ClipboardCheck, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LecturerLayout } from '../../../layouts/LecturerLayout';
import { getSession } from '../../../services/authService';
import { apiErrorMessage } from '../../../services/apiClient';
import { portalService, type ResourceSummary } from '../../../services/portalService';
import type { ApiRecord } from '../../../services/resourceService';
import { recordLabel } from '../portalUtils';

const resources = ['timetables', 'assignments', 'practicals', 'assignment-submissions', 'practical-submissions', 'announcements', 'notifications'];
type WorkItem = ApiRecord & { route: string; kind: string };
const timestamp = (value: unknown) => Date.parse(String(value));
const dateLabel = (value: unknown) => {
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
};

function SubmissionChart({ summary, asOf }: { summary: ResourceSummary[]; asOf: Date }) {
  const id = useId();
  const days = Array.from({ length: 7 }, (_, index) => {
    const start = new Date(Date.UTC(asOf.getUTCFullYear(), asOf.getUTCMonth(), asOf.getUTCDate() - 6 + index));
    return {
      label: start.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }),
      count: summary.reduce((sum, item) => sum + (item.days[start.toISOString().slice(0, 10)] || 0), 0),
    };
  });
  const maximum = Math.ceil(Math.max(4, ...days.map(day => day.count)) / 4) * 4;
  const points = days.map((day, index) => ({ ...day, x: 48 + index * 100, y: 216 - day.count / maximum * 176 }));
  const line = points.map((point, index) => {
    if (!index) return `M ${point.x} ${point.y}`;
    const previous = points[index - 1];
    const middle = (previous.x + point.x) / 2;
    return `C ${middle} ${previous.y}, ${middle} ${point.y}, ${point.x} ${point.y}`;
  }).join(' ');
  return <>
    <svg className="lecturer-submission-chart" viewBox="0 0 696 264" role="img" aria-labelledby={`${id}-title ${id}-description`}>
      <title id={`${id}-title`}>Coursework and practical submissions over the last seven days</title>
      <desc id={`${id}-description`}>{days.map(day => `${day.label}: ${day.count} submissions`).join(', ')}</desc>
      <defs><linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#00E5FF" stopOpacity=".3" /><stop offset="100%" stopColor="#30D158" stopOpacity=".02" /></linearGradient></defs>
      {[0, 1, 2, 3, 4].map(index => <g key={index}><line x1="48" x2="648" y1={216 - index * 44} y2={216 - index * 44} stroke="#2C2C2E" /><text x="32" y={220 - index * 44} textAnchor="end">{maximum / 4 * index}</text></g>)}
      <path d={`${line} L 648 216 L 48 216 Z`} fill={`url(#${id}-fill)`} />
      <path d={line} fill="none" stroke="#00E5FF" strokeWidth="2" />
      {points.map(point => <g key={point.label}><circle cx={point.x} cy={point.y} r="4" fill="#00E5FF"><title>{point.label}: {point.count} submissions</title></circle><text x={point.x} y="248" textAnchor="middle">{point.label}</text></g>)}
    </svg>
    <p className="lecturer-chart-note">Assignment and practical submissions by recorded submission date (UTC). {summary.reduce((sum, item) => sum + item.undated, 0)} undated records are excluded.</p>
  </>;
}

export function LecturerAcademicDashboard() {
  const [data, setData] = useState<Record<string, ApiRecord[]>>({});
  const [summaries, setSummaries] = useState<Record<string, ResourceSummary>>({});
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [asOf, setAsOf] = useState(() => new Date());
  const session = getSession();
  useEffect(() => {
    let active = true;
    Promise.allSettled(resources.map(resource => portalService.summary(resource))).then(results => {
      if (!active) return;
      const next: Record<string, ApiRecord[]> = {};
      const totals: Record<string, ResourceSummary> = {};
      const failures: string[] = [];
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') { next[resources[index]] = result.value.preview; totals[resources[index]] = result.value; }
        else failures.push(`${resources[index]}: ${apiErrorMessage(result.reason)}`);
      });
      setData(next); setSummaries(totals); setErrors(failures); setAsOf(new Date()); setLoading(false);
    });
    return () => { active = false; };
  }, [revision]);

  const submissions: WorkItem[] = [
    ...(data['assignment-submissions'] || []).map<WorkItem>(item => ({ ...item, route: 'assignment-submissions', kind: 'Coursework' })),
    ...(data['practical-submissions'] || []).map<WorkItem>(item => ({ ...item, route: 'practical-submissions', kind: 'Practical' })),
  ];
  const tasks: WorkItem[] = [
    ...(data.assignments || []).map<WorkItem>(item => ({ ...item, route: 'assignments', kind: 'Assignment' })),
    ...(data.practicals || []).map<WorkItem>(item => ({ ...item, route: 'practicals', kind: 'Practical' })),
  ];
  const pending = submissions.filter(item => ['submitted', 'late'].includes(String(item.status)))
    .sort((a, b) => (timestamp(a.submittedAt) || 0) - (timestamp(b.submittedAt) || 0));
  const lateCount = (summaries['assignment-submissions']?.statuses.late || 0) + (summaries['practical-submissions']?.statuses.late || 0);
  const published = tasks.filter(item => item.status === 'published');
  const deadlines = published.filter(item => timestamp(item.dueDate) >= asOf.getTime())
    .sort((a, b) => timestamp(a.dueDate) - timestamp(b.dueDate));
  const today = asOf.toLocaleDateString('en-US', { weekday: 'long' });
  const sessions = (data.timetables || []).filter(item => item.day === today)
    .sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)));
  const submissionsAvailable = Boolean(data['assignment-submissions'] && data['practical-submissions']);
  const courseworkAvailable = Boolean(data.assignments && data.practicals);
  const unread = (data.notifications || []).filter(item => !item.isRead);
  const announcements = [...(data.announcements || [])].sort((a, b) => (timestamp(b.createdAt) || 0) - (timestamp(a.createdAt) || 0));
  const metrics = [
    { label: 'Weekly teaching sessions', value: data.timetables?.length ?? '—', detail: 'Your assigned teaching timetable', path: 'timetable', icon: CalendarDays },
    { label: 'Published coursework', value: courseworkAvailable ? published.length : '—', detail: 'Assignments and practical exercises', path: 'assignments', icon: FileText },
    { label: 'Awaiting assessment', value: submissionsAvailable ? pending.length : '—', detail: 'Coursework and practical submissions', path: 'assignment-submissions', icon: ClipboardCheck },
  ];
  const message = (available: boolean, empty: string) => loading ? 'Loading…' : available ? empty : 'Data unavailable. Refresh to try again.';

  return <LecturerLayout title="Teaching dashboard"><div className="platform-page lecturer-dashboard">
    <div className="platform-heading">
      <div><div className="platform-eyebrow">LECTURER WORKSPACE · {asOf.toLocaleDateString(undefined, { dateStyle: 'long' })}</div><h1>Welcome, {session?.firstName || session?.name || 'Lecturer'}</h1><p>Your teaching schedule, coursework and student assessments at a glance.</p></div>
      <div className="platform-actions"><Link className="platform-primary" to="/lecturer/assignments">Manage coursework</Link><button disabled={loading} onClick={() => { setLoading(true); setRevision(value => value + 1); }}>Refresh overview</button></div>
    </div>
    {errors.length > 0 && <Alert severity="warning">{errors.join(' · ')}</Alert>}
    <div className="lecturer-kpis">{metrics.map(({ label, value, detail, path, icon: Icon }) => <Link className="platform-card lecturer-kpi" key={path} to={`/lecturer/${path}`}><div><span>{label}</span><Icon size={20} aria-hidden="true" /></div><strong className="platform-number">{loading ? '…' : value}</strong><small>{detail}</small><ArrowUpRight className="lecturer-kpi-arrow" size={16} aria-hidden="true" /></Link>)}</div>
    <div className="lecturer-dashboard-grid">
      <section className="platform-card lecturer-main-panel">
        <div className="lecturer-section-heading"><div><h2>Submission activity</h2><p>Student submissions over the last seven days</p></div><Link to="/lecturer/performance">Student performance <ArrowUpRight size={14} aria-hidden="true" /></Link></div>
        {loading ? <div className="platform-empty" role="status">Loading submissions…</div> : submissionsAvailable ? <SubmissionChart summary={[summaries['assignment-submissions'], summaries['practical-submissions']]} asOf={asOf} /> : <div className="platform-empty">Submission activity unavailable. Refresh to try again.</div>}
      </section>
      <section className="platform-card lecturer-side-panel">
        <div className="lecturer-section-heading"><div><h2>Assessment queue</h2><p>Oldest ungraded submissions first</p></div><ClipboardCheck size={18} aria-hidden="true" /></div>
        {!loading && submissionsAvailable && lateCount > 0 && <div className="lecturer-alert"><strong>{lateCount} late submission{lateCount === 1 ? '' : 's'} awaiting assessment</strong><span>Review these alongside your other ungraded work.</span></div>}
        {!loading && submissionsAvailable && pending.length ? pending.slice(0, 4).map(item => <Link className="platform-list-row" key={`${item.route}:${item._id}`} to={`/lecturer/${item.route}`}><div><strong>{recordLabel(item.studentId)}</strong><small>{item.kind} · {dateLabel(item.submittedAt)}</small></div><span className={`platform-badge platform-${String(item.status)}`}>{String(item.status)}</span></Link>) : <p role={loading ? 'status' : undefined} className={!loading && submissionsAvailable ? 'lecturer-good-status' : undefined}>{message(submissionsAvailable, 'No submissions awaiting assessment.')}</p>}
        <div className="lecturer-queue-links"><Link to="/lecturer/assignment-submissions">Coursework →</Link><Link to="/lecturer/practical-submissions">Practicals →</Link></div>
      </section>
      <section className="platform-card lecturer-main-panel">
        <div className="lecturer-section-heading"><div><h2>Today’s teaching</h2><p>{today} · Assigned classes and rooms</p></div><Link to="/lecturer/timetable">Full timetable <ArrowUpRight size={14} aria-hidden="true" /></Link></div>
        {!loading && sessions.length ? sessions.map(item => <Link className="platform-list-row" key={item._id} to="/lecturer/classes"><div><strong>{recordLabel(item.subjectId)}</strong><small>{recordLabel(item.classId)} · {String(item.room || 'Room to be confirmed')}</small></div><span className="lecturer-time">{String(item.startTime || '')}–{String(item.endTime || '')}</span></Link>) : <p role={loading ? 'status' : undefined}>{message(Boolean(data.timetables), 'No teaching sessions scheduled today.')}</p>}
        <Link className="platform-text-link" to="/lecturer/attendance">Record attendance →</Link>
      </section>
      <section className="platform-card lecturer-side-panel">
        <div className="lecturer-section-heading"><div><h2>Upcoming deadlines</h2><p>Published assignments and practicals</p></div></div>
        {!loading && courseworkAvailable && deadlines.length ? deadlines.slice(0, 4).map(item => <Link className="platform-list-row" key={`${item.route}:${item._id}`} to={`/lecturer/${item.route}`}><div><strong>{String(item.title)}</strong><small>{recordLabel(item.subjectId)} · {item.kind}</small></div><time dateTime={String(item.dueDate)}>{dateLabel(item.dueDate)}</time></Link>) : <p role={loading ? 'status' : undefined}>{message(courseworkAvailable, 'No upcoming coursework deadlines.')}</p>}
        <Link className="platform-text-link" to="/lecturer/practicals">Manage practicals →</Link>
      </section>
      <section className="platform-card lecturer-main-panel">
        <div className="lecturer-section-heading"><h2>Latest announcements</h2><Link to="/lecturer/announcements">View all <ArrowUpRight size={14} aria-hidden="true" /></Link></div>
        {!loading && announcements.length ? announcements.slice(0, 3).map(item => <Link className="platform-list-row" key={item._id} to="/lecturer/announcements"><div><strong>{String(item.title || 'Announcement')}</strong><small>{String(item.message || '').slice(0, 160)}</small></div></Link>) : <p role={loading ? 'status' : undefined}>{message(Boolean(data.announcements), 'No announcements available.')}</p>}
      </section>
      <section className="platform-card lecturer-side-panel">
        <div className="lecturer-section-heading"><h2>Notifications</h2><Bell size={18} aria-hidden="true" /></div>
        {!loading && unread.length ? unread.slice(0, 3).map(item => <Link className="platform-list-row" key={item._id} to="/lecturer/notifications"><div><strong>{String(item.title || 'Notification')}</strong><small>{String(item.message || '').slice(0, 120)}</small></div></Link>) : <p role={loading ? 'status' : undefined}>{message(Boolean(data.notifications), 'You’re all caught up.')}</p>}
        <Link className="platform-text-link" to="/lecturer/notifications">All notifications →</Link>
      </section>
    </div>
  </div></LecturerLayout>;
}
