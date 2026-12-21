import { useEffect, useId, useState } from 'react';
import { Alert } from '@mui/material';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Bell, CalendarDays, ClipboardCheck, BarChart3 } from 'lucide-react';
import { StudentLayout } from '../../../layouts/StudentLayout';
import { getSession } from '../../../services/authService';
import { apiErrorMessage } from '../../../services/apiClient';
import { portalService, type ResourceSummary } from '../../../services/portalService';
import type { ApiRecord } from '../../../services/resourceService';
import { recordLabel } from '../portalUtils';

const resources = ['timetables', 'assignments', 'practicals', 'grades', 'notifications', 'announcements'];
const dateLabel = (value: unknown) => {
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

function GradeChart({ grades }: { grades: ApiRecord[] }) {
  const gradient = useId();
  const points = grades.map((grade, i) => ({
    x: grades.length === 1 ? 336 : 48 + i * 576 / (grades.length - 1),
    y: 224 - Math.max(0, Math.min(100, Number(grade.marks))) * 1.92,
  }));
  const line = points.map(point => `${point.x},${point.y}`).join(' ');
  return <>
    <svg className="student-grade-chart" viewBox="0 0 672 280" role="img" aria-label="Published subject marks from zero to one hundred. Exact marks are listed below.">
      <defs><linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#00E5FF" stopOpacity=".3" /><stop offset="100%" stopColor="#30D158" stopOpacity=".02" /></linearGradient></defs>
      {[0, 25, 50, 75, 100].map(mark => <g key={mark}><line x1="48" x2="624" y1={224 - mark * 1.92} y2={224 - mark * 1.92} stroke="#2C2C2E" /><text x="32" y={228 - mark * 1.92} textAnchor="end">{mark}</text></g>)}
      {points.length > 1 && <><polygon points={`${points[0].x},224 ${line} ${points[points.length - 1].x},224`} fill={`url(#${gradient})`} /><polyline points={line} fill="none" stroke="#00E5FF" strokeWidth="2" strokeLinejoin="round" /></>}
      {points.map((point, i) => <g key={grades[i]._id}><circle cx={point.x} cy={point.y} r="4" fill="#00E5FF"><title>{recordLabel(grades[i].subjectId)}: {String(grades[i].marks)}%</title></circle><text x={point.x} y="256" textAnchor="middle">{i + 1}</text></g>)}
    </svg>
    <ol className="student-grade-key">{grades.map(grade => <li key={grade._id}><span>{recordLabel(grade.subjectId)}</span><strong>{String(grade.marks)}%</strong></li>)}</ol>
  </>;
}

export function StudentAcademicDashboard() {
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
      results.forEach((result, i) => {
        if (result.status === 'fulfilled') { next[resources[i]] = result.value.preview; totals[resources[i]] = result.value; }
        else failures.push(`${resources[i]}: ${apiErrorMessage(result.reason)}`);
      });
      setData(next); setSummaries(totals); setErrors(failures); setAsOf(new Date()); setLoading(false);
    });
    return () => { active = false; };
  }, [revision]);

  const grades = (data.grades || []).filter(grade => grade.status === 'published' && typeof grade.marks === 'number' && Number.isFinite(grade.marks));
  const average = grades.length ? `${(grades.reduce((sum, grade) => sum + Number(grade.marks), 0) / grades.length).toFixed(1)}%` : '—';
  const tasks = [...(data.assignments || []).map<ApiRecord & { route: string }>(task => ({ ...task, route: 'assignments' })), ...(data.practicals || []).map<ApiRecord & { route: string }>(task => ({ ...task, route: 'practicals' }))]
    .filter(task => task.status === 'published' && Date.parse(String(task.dueDate)) >= asOf.getTime())
    .sort((a, b) => Date.parse(String(a.dueDate)) - Date.parse(String(b.dueDate)));
  const today = asOf.toLocaleDateString('en-US', { weekday: 'long' });
  const sessions = (data.timetables || []).filter(item => item.day === today).sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)));
  const unread = (data.notifications || []).filter(item => !item.isRead);
  const metrics = [
    { label: 'Weekly sessions', value: data.timetables?.length ?? '—', detail: 'Your scheduled classes', path: 'timetable', icon: CalendarDays },
    { label: 'Upcoming coursework', value: data.assignments && data.practicals ? tasks.length : '—', detail: 'Published assignments & practicals', path: 'assignments', icon: ClipboardCheck },
    { label: 'Average published mark', value: average, detail: `${summaries.grades?.marksCount ?? 0} published assessments`, path: 'grades', icon: BarChart3 },
  ];
  const placeholder = (resource: string, empty: string) => loading ? 'Loading…' : data[resource] ? empty : 'Data unavailable. Refresh to try again.';

  return <StudentLayout title="Academic dashboard"><div className="platform-page student-dashboard">
    <div className="platform-heading"><div><div className="platform-eyebrow">STUDENT WORKSPACE · {asOf.toLocaleDateString(undefined, { dateStyle: 'long' })}</div><h1>Welcome, {session?.firstName || session?.name || 'Student'}</h1><p>Your classes, coursework and academic progress at a glance.</p></div><button disabled={loading} onClick={() => { setLoading(true); setRevision(value => value + 1); }}>Refresh overview</button></div>
    {errors.length > 0 && <Alert severity="warning">{errors.join(' · ')}</Alert>}
    <div className="student-kpis">{metrics.map(({ label, value, detail, path, icon: Icon }) => <Link className="platform-card student-kpi" key={path} to={`/student/${path}`}><div><span>{label}</span><Icon size={20} aria-hidden="true" /></div><strong className="platform-number">{loading ? '…' : value}</strong><small>{detail}</small><ArrowUpRight className="student-kpi-arrow" size={16} aria-hidden="true" /></Link>)}</div>
    <div className="student-dashboard-grid">
      <section className="platform-card student-main-panel"><div className="student-section-heading"><div><h2>Academic performance</h2><p>Published marks by assessment · 0–100%</p></div><Link to="/student/grades">View grades <ArrowUpRight size={14} aria-hidden="true" /></Link></div>{loading ? <div className="platform-empty" role="status">Loading published marks…</div> : grades.length ? <GradeChart grades={grades.slice(0, 8)} /> : <div className="platform-empty">{placeholder('grades', 'Your chart will appear when marks are published.')}</div>}</section>
      <section className="platform-card student-side-panel"><div className="student-section-heading"><h2>Notifications</h2><Bell size={18} aria-hidden="true" /></div><p>{loading ? 'Loading…' : data.notifications ? `${summaries.notifications?.unread ?? 0} unread notifications` : 'Notifications unavailable'}</p>{!loading && unread.slice(0, 4).map(item => <Link className={`student-notification${['urgent', 'high'].includes(String(item.priority)) ? ' student-alert' : ''}`} key={item._id} to="/student/notifications"><strong>{String(item.title || 'Notification')}</strong><span>{String(item.message || '')}</span></Link>)}{!loading && data.notifications && !summaries.notifications?.unread && <div className="student-good-status">You’re all caught up.</div>}<Link className="platform-text-link" to="/student/notifications">View all notifications →</Link></section>
      <section className="platform-card student-main-panel"><div className="student-section-heading"><div><h2>Upcoming deadlines</h2><p>Next published coursework due dates</p></div><Link to="/student/assignments">Coursework <ArrowUpRight size={14} aria-hidden="true" /></Link></div>{!loading && tasks.length ? tasks.slice(0, 5).map(task => <Link className="platform-list-row" key={`${task.route}:${task._id}`} to={`/student/${task.route}`}><div><strong>{String(task.title)}</strong><small>{recordLabel(task.subjectId)}</small></div><time dateTime={String(task.dueDate)}>{dateLabel(task.dueDate)}</time></Link>) : <p role={loading ? 'status' : undefined}>{loading ? 'Loading…' : data.assignments && data.practicals ? 'No upcoming deadlines recorded.' : 'Deadline data unavailable. Refresh to try again.'}</p>}</section>
      <section className="platform-card student-side-panel"><div className="student-section-heading"><h2>Today’s classes</h2><CalendarDays size={18} aria-hidden="true" /></div><p>{today}</p>{!loading && sessions.length ? sessions.map(item => <Link className="platform-list-row" key={item._id} to="/student/timetable"><div><strong>{recordLabel(item.subjectId)}</strong><small>{String(item.startTime || '')}–{String(item.endTime || '')} · {String(item.room || 'Room to be confirmed')}</small></div></Link>) : <p role={loading ? 'status' : undefined}>{placeholder('timetables', 'No classes scheduled today.')}</p>}<Link className="platform-text-link" to="/student/timetable">Full timetable →</Link></section>
      <section className="platform-card student-full-panel"><div className="student-section-heading"><h2>University announcements</h2><Link to="/student/announcements">View all <ArrowUpRight size={14} aria-hidden="true" /></Link></div>{!loading && data.announcements?.length ? data.announcements.slice(0, 3).map(item => <Link className="platform-list-row" key={item._id} to="/student/announcements"><div><strong>{String(item.title)}</strong><small>{String(item.message || '').slice(0, 160)}</small></div></Link>) : <p role={loading ? 'status' : undefined}>{placeholder('announcements', 'No announcements available.')}</p>}</section>
    </div>
  </div></StudentLayout>;
}
