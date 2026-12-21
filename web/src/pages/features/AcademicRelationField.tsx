import { useEffect, useState } from 'react';
import { Autocomplete, Button, TextField } from '@mui/material';
import { portalService } from '../../services/portalService';
import { apiErrorMessage } from '../../services/apiClient';
import type { ApiRecord } from '../../services/resourceService';
import { recordId, type Field } from './portalConfig';
import { recordLabel, optionParents } from './portalUtils';

export function AcademicRelationField({ field, form, onChange, error }: { field: Field; form: Record<string, unknown>; onChange: (value: string) => void; error?: string }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<ApiRecord[]>([]);
  const [selected, setSelected] = useState<ApiRecord | null>(null);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState('');
  const [retry, setRetry] = useState(0);
  const id = recordId(form[field.key]);
  const parents = JSON.stringify(optionParents(field, form));
  const requiredParents: Record<string, string> = { departments: 'facultyId', programmes: 'departmentId', batches: 'courseId', classes: 'batchId', subjects: Object.hasOwn(form, 'studentId') ? 'studentId' : 'classId' };
  const parent = requiredParents[field.relation || ''];
  const missingParent = parent && Object.hasOwn(form, parent) && !form[parent];
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      portalService.optionsPage(field.relation!, { page, limit: 20, search, selectedId: id || undefined, ...JSON.parse(parents) }).then(result => {
        if (active) { setItems(result.data); setSelected(result.selected); setPages(result.pagination.pages); setFailure(''); }
      }).catch(caught => { if (active) { setItems([]); setSelected(null); setFailure(apiErrorMessage(caught)); } }).finally(() => { if (active) setLoading(false); });
    }, 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [field.relation, id, page, search, parents, retry]);
  const choices = selected && !items.some(item => item._id === selected._id) ? [selected, ...items] : items;
  return <div><Autocomplete disabled={Boolean(missingParent)} options={choices} filterOptions={options => options} value={selected || null} loading={loading} getOptionLabel={item => `${recordLabel(item)}${item.code ? ` (${item.code})` : ''}`} isOptionEqualToValue={(a, b) => a._id === b._id} onChange={(_event, value) => { setSelected(value); onChange(value?._id || ''); }} onInputChange={(_event, value, reason) => { if (reason === 'input' || reason === 'clear') { setSearch(value); setPage(1); } }} renderInput={params => <TextField {...params} label={field.label} required={field.required} error={Boolean(error || failure || (id && !selected && !loading))} helperText={error || (missingParent ? 'Choose the parent record first.' : failure) || (id && !selected && !loading ? 'The saved selection is unavailable for these parents. Choose an eligible record.' : 'Search by name or code.')} />} />
    <div className="platform-actions"><Button size="small" disabled={loading || page <= 1} onClick={() => setPage(value => value - 1)}>Previous choices</Button><span>{page} / {Math.max(1, pages)}</span><Button size="small" disabled={loading || page >= pages} onClick={() => setPage(value => value + 1)}>More choices</Button>{failure && <Button size="small" onClick={() => setRetry(value => value + 1)}>Retry</Button>}</div>
  </div>;
}
