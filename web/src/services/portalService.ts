import { apiClient } from './apiClient';
import { resourceService, type ApiRecord, type ListParams, type PageResult } from './resourceService';
import { allPlatformRecords } from './platformService';
export type PortalOptions = Record<string, ApiRecord[]>;
export type ResourceSummary = { total: number; statuses: Record<string, number>; unread: number; upcoming: number; averageMark: number | null; marksCount: number; undated: number; months: Record<string, number>; days: Record<string, number>; countries: Record<string, number>; plans: Record<string, number>; preview: ApiRecord[]; attention: ApiRecord[] };
export const portalService = {
  summary: (resource: string): Promise<ResourceSummary> => apiClient.get<{ data: Record<string, ResourceSummary> }>('/data/summary', { params: { resources: resource, day: new Date().toLocaleDateString('en-US', { weekday: 'long' }) } }).then(result => result.data.data[resource]),
  // Compatibility for older overview consumers: follow every page, never silently truncate.
  list: async (resource: string): Promise<ApiRecord[]> => {
    if (!['students', 'lecturers'].includes(resource)) return allPlatformRecords(resource);
    const first = await portalService.page(resource, { page: 1, limit: 100 });
    const records = [...first.data];
    for (let page = 2; page <= first.pagination.pages; page++) records.push(...(await portalService.page(resource, { page, limit: 100 })).data);
    return records;
  },
  page: (resource: string, params: ListParams): Promise<PageResult<ApiRecord>> => apiClient.get<PageResult<ApiRecord>>(`/${['students', 'lecturers'].includes(resource) ? 'people' : 'data'}/${resource}`, { params }).then(r => r.data),
  optionsPage: (resource: string, params: ListParams): Promise<PageResult<ApiRecord> & { selected: ApiRecord | null }> => apiClient.get(`/data/options/${resource}`, { params }).then(r => r.data),
  get: (resource: string, id: string): Promise<ApiRecord> => ['students', 'lecturers'].includes(resource) ? apiClient.get<{ data: ApiRecord }>(`/people/${resource}/${id}`).then(r => r.data.data) : resourceService.get(resource, id),
  save: (resource: string, body: Record<string, unknown>, id?: string) => {
    const path = `/${['students', 'lecturers'].includes(resource) ? 'people' : 'data'}/${resource}${id ? `/${id}` : ''}`;
    return id ? apiClient.patch(path, body) : apiClient.post(path, body);
  },
  options: (): Promise<PortalOptions> => apiClient.get<{ data: PortalOptions }>('/data/options').then(r => r.data.data),
};
