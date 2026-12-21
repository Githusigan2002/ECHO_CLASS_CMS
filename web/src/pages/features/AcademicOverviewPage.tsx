import { AcademicReportsPage } from './AcademicReportsPage';
import { useEffect, useState } from 'react';
import { Button } from '@mui/material';
import { academicService, useTeachingPolicy, type Allocation } from '../../services/academicService';
import { apiErrorMessage } from '../../services/apiClient';
import { Alert } from '@mui/material';
import { Link } from 'react-router-dom';
import { AcademicPortalLayout } from '../../layouts/AcademicPortalLayout';
import type { ApiRecord } from '../../services/resourceService';
import { recordLabel } from './portalUtils';
import { recordId, type Portal } from './portalConfig';
import { usePortalRecords } from './usePortalRecords';
import { UniversityAdminDashboard } from './UniversityAdminDashboard';
import { StudentAcademicDashboard } from './student/StudentAcademicDashboard';
import { LecturerAcademicDashboard } from './lecturer/LecturerAcademicDashboard';

export function AcademicOverviewPage({ portal }: { portal: Portal }) {
  return portal === 'admin' ? <UniversityAdminDashboard /> : portal === 'student' ? <StudentAcademicDashboard /> : <LecturerAcademicDashboard />;
}

export function AcademicClassesPage() {
  const { policy, error, refresh } = useTeachingPolicy();
  if (!policy || error) return <AcademicPortalLayout portal="lecturer" title="My classes">{error ? <Alert severity="error">{error}<Button onClick={refresh}>Retry</Button></Alert> : <p role="status">Loading class allocations...</p>}</AcademicPortalLayout>;
  return policy.enabled ? <AllocatedClassesPage /> : <LegacyClassesPage />;
}
function AllocatedClassesPage() {
  const [page, setPage] = useState(1), [revision, setRevision] = useState(0);
  const [rows, setRows] = useState<Allocation[]>([]), [pages, setPages] = useState(0), [error, setError] = useState('');
  const [loaded, setLoaded] = useState(''); const key = `${page}:${revision}`;
  useEffect(() => { let active = true; academicService.allocations({ page, limit: 10, status: 'active' }).then(result => { if (active) { setRows(result.data); setPages(result.pagination.pages); setError(''); } }).catch(caught => { if (active) setError(apiErrorMessage(caught)); }).finally(() => { if (active) setLoaded(key); }); return () => { active = false; }; }, [page, key]);
  return <AcademicPortalLayout portal="lecturer" title="My classes"><div className="platform-page"><div className="platform-heading"><div><h1>My classes</h1><p>Current and upcoming teaching allocations. Weekly timetable edits do not change these responsibilities.</p></div><Button onClick={() => setRevision(old => old + 1)}>Refresh allocations</Button></div>{error && <Alert severity="error">{error}</Alert>}{loaded !== key ? <p role="status">Loading class allocations...</p> : !error && <><div className="platform-stats">{rows.map(row => <section className="platform-card" key={row._id}><h2>{recordLabel(row.classId)}</h2><p>{recordLabel(row.subjectId)}</p><p>Valid from {new Date(row.validFrom).toLocaleString()}{row.validUntil ? ` until ${new Date(row.validUntil).toLocaleString()}` : '; ongoing'}</p><Link to="/lecturer/attendance">Open session attendance</Link></section>)}</div>{!rows.length && <p>No active teaching allocations. Your own historical sessions remain available in attendance.</p>}<div className="platform-pagination"><Button disabled={page <= 1} onClick={() => setPage(old => old - 1)}>Previous</Button><span>Page {page} of {Math.max(1, pages)}</span><Button disabled={page >= pages} onClick={() => setPage(old => old + 1)}>Next</Button></div></>}</div></AcademicPortalLayout>;
}
function LegacyClassesPage() {
  const { items, loading, error, refresh } = usePortalRecords('timetables');
  const classes = new Map<string, { name: string; sessions: ApiRecord[] }>();
  items.forEach(session => { const id = recordId(session.classId); const group = classes.get(id) || { name: recordLabel(session.classId), sessions: [] }; group.sessions.push(session); classes.set(id, group); });
  return <AcademicPortalLayout portal="lecturer" title="My classes"><div className="platform-page"><div className="platform-heading"><div><h1>My classes</h1><p>Classes assigned to you in the teaching timetable.</p></div><button disabled={loading} onClick={refresh}>Refresh</button></div>{error && <Alert severity="error">{error}</Alert>}{loading ? <p role="status">Loading classes…</p> : !error && <>{!classes.size && <div className="platform-card platform-empty">No classes have been assigned yet.</div>}<div className="platform-stats">{[...classes].map(([id, group]) => <section key={id} className="platform-card"><h2>{group.name}</h2><p>{group.sessions.length} weekly session{group.sessions.length === 1 ? '' : 's'}</p>{group.sessions.map(s => <p key={s._id}><strong>{recordLabel(s.subjectId)}</strong><br />{String(s.day || '')} · {String(s.startTime || '')}–{String(s.endTime || '')}<br />{String(s.room || 'Room not recorded')}</p>)}<Link to="/lecturer/attendance">Manage attendance →</Link></section>)}</div></>}</div></AcademicPortalLayout>;
}

export function AcademicPerformancePage() { return <AcademicReportsPage portal="lecturer" />; }
