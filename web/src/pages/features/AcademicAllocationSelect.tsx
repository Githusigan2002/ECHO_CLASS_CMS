import { useEffect, useState } from 'react';
import { Button, MenuItem, TextField } from '@mui/material';
import { academicService, type Allocation } from '../../services/academicService';
import { apiErrorMessage } from '../../services/apiClient';
import { recordLabel } from './portalUtils';

export function AcademicAllocationSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Allocation[]>([]);
  const [pages, setPages] = useState(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    academicService.allocations({ page, limit: 20, status: 'active', selectedId: value || undefined }).then(result => {
      if (active) { setRows(result.selected && !result.data.some(row => row._id === result.selected!._id) ? [result.selected, ...result.data] : result.data); setPages(result.pagination.pages); setError(''); }
    }).catch(caught => { if (active) setError(apiErrorMessage(caught)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, value, retry]);
  return <div className="wide"><TextField select fullWidth required label="Teaching allocation" value={rows.some(row => row._id === value) ? value : ''} onChange={event => onChange(event.target.value)} error={Boolean(error)} helperText={error || (loading ? 'Loading teaching allocations...' : 'Choose a class, subject and allocated lecturer.')}><MenuItem value="">Choose allocation</MenuItem>{rows.map(row => <MenuItem key={row._id} value={row._id}>{recordLabel(row.classId)} / {recordLabel(row.subjectId)} / {recordLabel(row.lecturerId)}</MenuItem>)}</TextField><div className="platform-actions"><Button disabled={page <= 1} onClick={() => setPage(old => old - 1)}>Previous allocations</Button><span>{page} / {Math.max(1, pages)}</span><Button disabled={page >= pages} onClick={() => setPage(old => old + 1)}>More allocations</Button>{error && <Button onClick={() => setRetry(old => old + 1)}>Retry</Button>}</div></div>;
}
