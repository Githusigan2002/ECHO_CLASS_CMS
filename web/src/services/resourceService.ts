import { apiClient } from './apiClient';

export interface ApiRecord { _id: string; [key: string]: unknown }
export interface PageResult<T> { data: T[]; pagination: { page: number; limit: number; total: number; pages: number } }
export type ListParams = { page?: number; limit?: number; search?: string; sort?: string; order?: string; [key: string]: string | number | undefined };

export const resourceService = {
  async list<T extends ApiRecord>(resource: string, page = 1, limit = 100, filters: ListParams = {}): Promise<PageResult<T>> {
    return (await apiClient.get<PageResult<T>>(`/data/${resource}`, { params: { ...filters, page, limit } })).data;
  },
  async get<T extends ApiRecord>(resource: string, id: string): Promise<T> { return (await apiClient.get<{ data: T }>(`/data/${resource}/${id}`)).data.data; },
  async create<T extends ApiRecord>(resource: string, body: Record<string, unknown>): Promise<T> { return (await apiClient.post<{ data: T }>(`/data/${resource}`, body)).data.data; },
  async update<T extends ApiRecord>(resource: string, id: string, body: Record<string, unknown>): Promise<T> { return (await apiClient.patch<{ data: T }>(`/data/${resource}/${id}`, body)).data.data; },
  async remove(resource: string, id: string): Promise<void> { await apiClient.delete(`/data/${resource}/${id}`); },
};
