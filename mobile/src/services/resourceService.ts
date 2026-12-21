import { ApiError, apiRequest } from '@/api/client';

type NamedRef = string | { _id: string; name?: string; code?: string } | null;
export interface LearningResource {
  _id: string;
  title: string;
  description?: string;
  resourceType?: string;
  classId?: NamedRef;
  subjectId?: NamedRef;
  fileIds?: string[];
  externalUrl?: string;
  isPublished: boolean;
  version?: number;
  legacyFileCount?: number;
}
interface Envelope<T> { success: boolean; data: T }
export interface ResourcePage { rows: LearningResource[]; page: number; pages: number }

export function resourceRefName(value: NamedRef | undefined, fallback: string): string {
  return value && typeof value === 'object' ? value.name || value.code || fallback : fallback;
}

export const resourceService = {
  async create(input: { classId: string; subjectId: string; title: string; description: string; resourceType: 'pdf' | 'document' | 'video' | 'link' | 'other'; fileIds: string[]; externalUrl?: string }): Promise<LearningResource> {
    const result = await apiRequest<Envelope<LearningResource>>('/data/resources', { authenticated: true, method: 'POST', body: { ...input, isPublished: false } });
    if (!result.success || !result.data?._id || result.data.isPublished !== false || !Number.isSafeInteger(result.data.version)) throw new ApiError('Resource draft was not confirmed. Refresh before trying again.', 'SERVER_ERROR');
    return result.data;
  },
  async publish(resource: LearningResource): Promise<LearningResource> {
    const result = await apiRequest<Envelope<LearningResource>>(`/data/resources/${encodeURIComponent(resource._id)}`, { authenticated: true, method: 'PATCH', body: { isPublished: true, expectedVersion: resource.version } });
    if (!result.success || result.data?._id !== resource._id || !result.data.isPublished || !Number.isSafeInteger(result.data.version)) throw new ApiError('Resource publication was not confirmed. Refresh before trying again.', 'SERVER_ERROR');
    return result.data;
  },
  async list(page = 1): Promise<ResourcePage> {
    const result = await apiRequest<Envelope<unknown> & { pagination?: { page: number; pages: number } }>(`/data/resources?page=${page}&limit=20&sort=createdAt&order=desc`, { authenticated: true });
    if (!result.success || !Array.isArray(result.data) || !result.pagination) throw new ApiError('Invalid learning resources response.', 'SERVER_ERROR');
    return { rows: result.data as LearningResource[], page: result.pagination.page, pages: result.pagination.pages };
  },
  async detail(id: string): Promise<LearningResource> {
    const result = await apiRequest<Envelope<LearningResource>>(`/data/resources/${encodeURIComponent(id)}`, { authenticated: true });
    if (!result.success || !result.data?._id || !result.data.title) throw new ApiError('Invalid learning resource response.', 'SERVER_ERROR');
    return result.data;
  },
};
