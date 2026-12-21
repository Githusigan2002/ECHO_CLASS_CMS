import { useEffect, useRef, useState } from 'react';
import { Alert, Button, LinearProgress } from '@mui/material';
import { privateFileService, type PrivateFile, type FileTarget } from '../services/privateFileService';
import { apiErrorMessage } from '../services/apiClient';

export function PrivateAttachments({ ids, legacyCount = 0 }: { ids: unknown; legacyCount?: number }) {
  const key = Array.isArray(ids) ? ids.map(String).join(',') : '';
  const [files, setFiles] = useState<Array<PrivateFile | { _id: string; unavailable: true }>>([]);
  const [error, setError] = useState(''), [busy, setBusy] = useState('');
  useEffect(() => {
    let active = true;
    void Promise.all(key ? key.split(',').map(id => privateFileService.metadata(id).catch(() => ({ _id: id, unavailable: true as const }))) : []).then(result => { if (active) setFiles(result); });
    return () => { active = false; };
  }, [key]);
  return <div style={{ minWidth: 0, maxWidth: '100%', overflowWrap: 'anywhere' }}>{files.map(file => 'unavailable' in file ? <p key={file._id}>Private file unavailable.</p> : <div key={file._id}><Button sx={{ maxWidth: '100%', minWidth: 0, overflowWrap: 'anywhere', textAlign: 'left' }} disabled={busy === file._id || !file.downloadAvailable} onClick={() => { setBusy(file._id); setError(''); void privateFileService.download(file).catch(caught => setError(apiErrorMessage(caught))).finally(() => setBusy('')); }}>Download {file.name}</Button><small>{Math.ceil(file.size / 1024)} KiB</small></div>)}{!key && <span>No private files attached.</span>}{legacyCount > 0 && <p>{legacyCount} legacy file reference{legacyCount === 1 ? '' : 's'} could not be verified. Contact your university for recovery.</p>}{error && <Alert severity="error">{error}</Alert>}</div>;
}

export function PrivateFilePicker({ target, value, onChange, disabled, onBusyChange }: { target: FileTarget; value: string[]; onChange: (ids: string[]) => void; disabled: boolean; onBusyChange: (busy: boolean) => void }) {
  const [file, setFile] = useState<File>(), [requestKey, setRequestKey] = useState('');
  const [progress, setProgress] = useState(0), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [completed, setCompleted] = useState('');
  const chooser = useRef<HTMLInputElement>(null);
  const upload = useRef<{ controller: AbortController; intentId?: string } | null>(null);
  const createdIds = useRef(new Set<string>());
  const maximum = target.resource === 'harassment-reports' ? 5 : 1;
  useEffect(() => () => {
    upload.current?.controller.abort();
    // Attached files are protected by the server. Only abandoned uploads can
    // be cancelled when this editor closes, including a failed form save.
    for (const id of createdIds.current) void privateFileService.cancel(id).catch(() => {});
  }, []);
  const run = async (selected: File, key: string) => {
    if (maximum > 1 && value.length >= maximum) { setError('Choose at most five evidence files.'); return; }
    const attempt = { controller: new AbortController(), intentId: undefined as string | undefined };
    upload.current = attempt; setBusy(true); onBusyChange(true); setError(''); setCompleted(''); setProgress(0);
    try {
      const result = await privateFileService.upload(selected, target, key, attempt.controller.signal, setProgress, id => { attempt.intentId = id; createdIds.current.add(id); });
      if (attempt.controller.signal.aborted) return;
      if (result.state !== 'ready') throw new Error('The file has not passed validation and scanning.');
      onChange(maximum === 1 ? [result._id] : [...value.filter(id => id !== result._id), result._id]);
      setCompleted(`${result.name} is ready. Save this form to attach it.`); setFile(undefined);
    } catch (caught) { if (!attempt.controller.signal.aborted) setError(apiErrorMessage(caught)); }
    finally { if (upload.current === attempt) { setBusy(false); onBusyChange(false); } }
  };
  const cancel = () => {
    const attempt = upload.current; attempt?.controller.abort();
    if (attempt?.intentId) void privateFileService.cancel(attempt.intentId).catch(() => { /* An active scan settles first; the orphan cleanup handles abandoned uploads. */ });
    setError(''); setBusy(false); onBusyChange(false); setFile(undefined); setCompleted('Upload cancelled. Previously saved attachments are retained.');
  };
  return <section aria-label="Private file attachments" style={{ marginTop: 20, minWidth: 0, maxWidth: '100%', overflowWrap: 'anywhere' }}><h3>{maximum > 1 ? 'Private evidence files' : 'Private file'}</h3><p>PDF, UTF-8 text, PNG or JPEG; up to 10 MiB per file. Files must pass validation and security scanning before attachment.</p>
    <input ref={chooser} aria-label="Choose private file" type="file" accept=".pdf,.txt,.png,.jpg,.jpeg" style={{ maxWidth: '100%' }} disabled={disabled || busy} onChange={event => { const selected = event.target.files?.[0]; event.target.value = ''; if (!selected) return; const key = crypto.randomUUID().replaceAll('-', '_'); setFile(selected); setRequestKey(key); void run(selected, key); }} />
    {busy && <><LinearProgress variant="determinate" value={progress} aria-label="File upload progress" /><p role="status">{progress < 100 ? `Uploading ${progress}%` : 'Checking file content and security scan…'}</p><Button onClick={cancel}>Cancel upload</Button></>}
    {error && <Alert severity="error">{error} {file && <Button disabled={busy} onClick={() => void run(file, requestKey)}>Retry upload</Button>}</Alert>}
    {completed && <p role="status">{completed}</p>}
    {value.length > 0 && <><p>{value.length} selected file{value.length === 1 ? '' : 's'}. Saving the form confirms the attachment.</p><PrivateAttachments ids={value} /><Button disabled={disabled || busy} onClick={() => { onChange([]); setCompleted('File selection removed. Save the form to confirm the change.'); chooser.current?.focus(); }}>Remove file selection</Button></>}
  </section>;
}
