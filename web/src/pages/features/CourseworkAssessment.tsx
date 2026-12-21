import { useEffect, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';
import { apiClient, apiErrorMessage } from '../../services/apiClient';
import type { ApiRecord, PageResult } from '../../services/resourceService';
import { PrivateAttachments } from '../../components/PrivateFiles';
import { recordLabel } from './portalUtils';

export function AssessmentEditor({ resource, item, administrator, maximum, onSaved, onCancel }: { resource: string; item: ApiRecord; administrator: boolean; maximum?: number; onSaved: () => void; onCancel: () => void }) {
  const draft = item.draftAssessment && typeof item.draftAssessment === 'object' ? item.draftAssessment as Record<string, unknown> : item;
  const parent = (resource === 'assignment-submissions' ? item.assignmentId : item.practicalExerciseId) as Record<string, unknown> | undefined;
  const maximumMarks = resource === 'grades' ? 100 : maximum ?? (typeof parent?.totalMarks === 'number' ? parent.totalMarks : undefined);
  const [marks, setMarks] = useState(draft.marks == null ? '' : String(draft.marks));
  const [feedback, setFeedback] = useState(String(draft.feedback || '')), [grade, setGrade] = useState(String(draft.grade || ''));
  const [reason, setReason] = useState(String(draft.reason || '')), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const released = ['graded', 'published'].includes(String(item.status));
  const canRelease = Boolean(item.draftAssessment) || resource === 'grades' && item.status === 'draft';
  const savedValues = marks.trim() !== '' && Number(marks) === draft.marks && feedback === String(draft.feedback || '') && grade === String(draft.grade || '');
  const perform = async (action: 'draft' | 'release') => {
    setBusy(true); setError('');
    try {
      await apiClient.post(`/coursework/${resource}/${item._id}/assessment`, { action, expectedVersion: Number(item.version || 0), ...(action === 'draft' ? { marks: marks.trim() === '' ? null : Number(marks), feedback, ...(resource === 'grades' ? { grade } : {}) } : {}), reason });
      onSaved();
    } catch (caught) { setError(apiErrorMessage(caught)); } finally { setBusy(false); }
  };
  const history = Array.isArray(item.assessmentHistory) ? item.assessmentHistory as Array<Record<string, unknown>> : [];
  return <><p>{released ? 'The released result stays visible to the student until a correction draft is explicitly released.' : 'Save an assessment draft, review it, then explicitly release the result to the student.'}</p><p>Maximum marks: {maximumMarks ?? 'Review the task maximum before assessment.'}</p>
    {resource !== 'grades' && <><PrivateAttachments ids={item.fileIds} />{Boolean(item.submissionText) && <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{String(item.submissionText)}</p>}</>}
    {error && <Alert severity="error">{error}</Alert>}
    <div className="academic-modal-form" style={{ marginTop: 16 }}><TextField label="Assessment marks" type="number" required value={marks} onChange={event => setMarks(event.target.value)} disabled={busy} slotProps={{ htmlInput: { min: 0, max: maximumMarks, step: 'any' } }} helperText={resource === 'grades' ? 'Subject mark out of 100. Task assessments remain separate.' : 'Use the maximum shown above.'} />{resource === 'grades' && <TextField label="Letter grade" value={grade} onChange={event => setGrade(event.target.value)} disabled={busy} />}<TextField className="wide" fullWidth multiline minRows={3} label="Assessment feedback" value={feedback} onChange={event => setFeedback(event.target.value)} disabled={busy} /><TextField className="wide" fullWidth multiline required={released || administrator} label="Correction or oversight reason" value={reason} onChange={event => setReason(event.target.value)} disabled={busy} helperText={released || administrator ? 'At least five characters are required.' : 'Optional for an initial lecturer assessment.'} /></div>
    <div className="platform-actions" style={{ marginTop: 20 }}><Button disabled={busy} onClick={onCancel}>Cancel</Button><Button disabled={busy || !marks.trim()} onClick={() => void perform('draft')}>Save assessment draft</Button>{canRelease && <Button variant="contained" disabled={busy || !savedValues} onClick={() => void perform('release')}>Release saved result</Button>}</div>{canRelease && !savedValues && <p role="status">Save your changed assessment values before releasing the result.</p>}
    {history.length > 0 && <details style={{ marginTop: 20 }}><summary>Assessment history ({history.length})</summary><ol>{history.map((row, index) => <li key={index}>Version {String(row.version)}: {String(row.action)}, mark {String(row.marks)}. {row.occurredAt ? new Date(String(row.occurredAt)).toLocaleString() : ''} Actor {String(row.actorUserId)}{row.reason ? `; ${row.reason}` : ''}</li>)}</ol></details>}
  </>;
}

type QueueResult = PageResult<ApiRecord> & { task: ApiRecord; resource: string };
export function TaskAssessmentQueue({ resource, task, administrator, onClose }: { resource: string; task: ApiRecord; administrator: boolean; onClose: () => void }) {
  const [page, setPage] = useState(1), [revision, setRevision] = useState(0), [result, setResult] = useState<QueueResult>();
  const [error, setError] = useState(''), [loaded, setLoaded] = useState(''), [assessing, setAssessing] = useState<ApiRecord | null>(null);
  const key = `${page}:${revision}`;
  useEffect(() => { let active = true; apiClient.get<QueueResult>(`/coursework/${resource}/${task._id}/submissions`, { params: { page, limit: 20 } }).then(response => { if (active) { setResult(response.data); setError(''); } }).catch(caught => { if (active) setError(apiErrorMessage(caught)); }).finally(() => { if (active) setLoaded(key); }); return () => { active = false; }; }, [resource, task._id, page, key]);
  return <Dialog open onClose={onClose} fullWidth maxWidth="lg" className="academic-role-dialog"><DialogTitle>Assessment queue: {String(task.title)}</DialogTitle><DialogContent><p>Maximum marks: {String(task.totalMarks)}. Draft assessments remain private until release.</p>{error && <Alert severity="error">{error} <Button onClick={() => setRevision(value => value + 1)}>Retry queue</Button></Alert>}{loaded !== key ? <p role="status">Loading submissions...</p> : !error && result && <><div className="platform-table-wrap" role="region" aria-label="Task submissions table" tabIndex={0}><table className="platform-table"><thead><tr><th>Student</th><th>Code</th><th>Submitted</th><th>Status</th><th>Released mark</th><th>Action</th></tr></thead><tbody>{result.data.map(row => <tr key={row._id}><td>{String(row.studentName)}</td><td>{recordLabel(row.studentId)}</td><td>{row.submittedAt ? new Date(String(row.submittedAt)).toLocaleString() : 'Not recorded'}</td><td>{String(row.status)}{row.draftAssessment ? ' (draft saved)' : ''}</td><td>{row.status === 'graded' && typeof row.marks === 'number' ? row.marks : 'Not released'}</td><td><Button onClick={() => setAssessing(row)}>Assess submission</Button></td></tr>)}</tbody></table></div>{!result.data.length && <p>No work has been submitted for this task.</p>}<div className="platform-pagination"><Button disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Previous submissions</Button><span>Page {page} of {Math.max(1, result.pagination.pages)}</span><Button disabled={page >= result.pagination.pages} onClick={() => setPage(value => value + 1)}>Next submissions</Button></div></>}
      <Dialog open={Boolean(assessing)} onClose={() => setAssessing(null)} fullWidth maxWidth="md"><DialogTitle>Assess submission</DialogTitle><DialogContent>{assessing && result && <AssessmentEditor key={assessing._id} resource={result.resource} item={assessing} administrator={administrator} maximum={Number(task.totalMarks)} onSaved={() => { setAssessing(null); setRevision(value => value + 1); }} onCancel={() => setAssessing(null)} />}</DialogContent></Dialog>
    </DialogContent><DialogActions><Button onClick={onClose}>Close assessment queue</Button></DialogActions></Dialog>;
}
