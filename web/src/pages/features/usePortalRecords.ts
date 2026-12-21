import { useEffect, useState } from 'react';
import { apiErrorMessage } from '../../services/apiClient';
import { portalService } from '../../services/portalService';
import type { ApiRecord, ListParams, PageResult } from '../../services/resourceService';
import { normalizePerson } from './portalUtils';

export function usePortalRecords(resource: string, params?: ListParams) {
  const [items, setItems] = useState<ApiRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [pagination, setPagination] = useState<PageResult<ApiRecord>['pagination']>({ page: 1, limit: 10, total: 0, pages: 0 });
  const [loadedQuery, setLoadedQuery] = useState('');
  const query = params ? JSON.stringify(params) : '';
  useEffect(() => {
    let active = true;
    const request = query ? portalService.page(resource, JSON.parse(query)) : portalService.list(resource).then(data => ({ data, pagination: { page: 1, limit: data.length, total: data.length, pages: 1 } }));
    request.then(result => {
      if (!active) return;
      const data = result.data;
      setItems(['students', 'lecturers'].includes(resource) ? data.map(normalizePerson) : data);
      setPagination(result.pagination);
      setError('');
    }).catch(err => { if (active) setError(apiErrorMessage(err)); })
      .finally(() => { if (active) { setLoading(false); setLoadedQuery(query); } });
    return () => { active = false; };
  }, [resource, revision, query]);
  return { items, pagination, loading: loading || loadedQuery !== query, error, refresh: () => { setLoading(true); setRevision(r => r + 1); } };
}
