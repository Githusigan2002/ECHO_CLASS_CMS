import { useEffect, useState } from 'react';
import { apiClient, apiErrorMessage } from '../../services/apiClient';
type Event = { _id: string; action: string; actorUserId: string | null; resourceType: string; resourceId: string; occurredAt: string; outcome: string };
export function AuditHistory() {
  const [events, setEvents] = useState<Event[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    apiClient.get<{ data: Event[]; pagination: { pages: number } }>(`/security/audit?page=${page}`).then(({ data }) => {
      if (active) { setEvents(data.data); setPages(Math.max(1, data.pagination.pages)); setError(''); }
    }).catch(error => { if (active) setError(apiErrorMessage(error)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, revision]);
  return <section className="platform-card"><div className="platform-toolbar"><h2>Administrative audit</h2><button disabled={loading} onClick={() => { setLoading(true); setRevision(value => value + 1); }}>Refresh audit</button></div><p>Recorded changes within your permitted scope. Sensitive case history is restricted separately.</p>{error && <div role="alert" className="platform-error">{error}</div>}{loading ? <p role="status">Loading audit events…</p> : !error && (events.length ? <div className="platform-table-wrap"><table className="platform-table"><thead><tr><th scope="col">Time</th><th scope="col">Action</th><th scope="col">Actor ID</th><th scope="col">Resource</th></tr></thead><tbody>{events.map(event => <tr key={event._id}><td>{new Date(event.occurredAt).toLocaleString()}</td><td>{event.action.replaceAll('.', ' ').replaceAll('_', ' ')}</td><td>{event.actorUserId || 'System migration'}</td><td>{event.resourceType.replaceAll('_', ' ')} · {event.resourceId}</td></tr>)}</tbody></table></div> : <p>No audit events have been recorded in your scope.</p>)}<div className="platform-pagination"><button disabled={loading || page <= 1} onClick={() => { setLoading(true); setPage(value => value - 1); }}>Previous</button><span>Page {page} of {pages}</span><button disabled={loading || page >= pages} onClick={() => { setLoading(true); setPage(value => value + 1); }}>Next</button></div></section>;
}
