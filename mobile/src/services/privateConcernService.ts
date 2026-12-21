import { ApiError, apiRequest } from '@/api/client';

export const concernCategories = ['verbal', 'physical', 'sexual', 'bullying', 'discrimination', 'online', 'other'] as const;
export type ConcernCategory = typeof concernCategories[number];
export type ConcernStatus = 'submitted' | 'under_review' | 'resolved' | 'rejected';

export interface ConcernSummary {
  _id: string;
  subject: string;
  category: ConcernCategory;
  status: ConcernStatus;
  createdAt: string;
  version: number;
}
export interface PrivateConcern extends ConcernSummary {
  description: string;
  incidentDate?: string;
  fileIds: string[];
  legacyFileCount: number;
  studentUpdates: { message: string; occurredAt: string }[];
}
export interface ConcernPage { rows: ConcernSummary[]; page: number; pages: number; total: number }
export interface ConcernDraft { category: ConcernCategory; subject: string; description: string; incidentDate: string; fileIds: string[] }

interface Envelope { success: boolean; data: unknown; pagination?: { page: number; pages: number; total: number } }
const objectId = /^[a-f\d]{24}$/i;
const statuses: ConcernStatus[] = ['submitted', 'under_review', 'resolved', 'rejected'];
const invalid = () => new ApiError('The private concern response was invalid. Refresh before continuing.', 'SERVER_ERROR');

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid();
  return value as Record<string, unknown>;
}
function summary(value: unknown): ConcernSummary {
  const source = record(value);
  if (typeof source._id !== 'string' || !objectId.test(source._id) ||
      typeof source.subject !== 'string' || typeof source.createdAt !== 'string' ||
      !concernCategories.includes(source.category as ConcernCategory) ||
      !statuses.includes(source.status as ConcernStatus) ||
      !Number.isSafeInteger(source.version) || Number(source.version) < 0) throw invalid();
  return {
    _id: source._id, subject: source.subject, category: source.category as ConcernCategory,
    status: source.status as ConcernStatus, createdAt: source.createdAt, version: Number(source.version),
  };
}
function detail(value: unknown): PrivateConcern {
  const source = record(value);
  const base = summary(source);
  if (typeof source.description !== 'string' ||
      (source.incidentDate != null && typeof source.incidentDate !== 'string') ||
      (source.fileIds != null && (!Array.isArray(source.fileIds) || source.fileIds.some(id => typeof id !== 'string' || !objectId.test(id)))) ||
      (source.studentUpdates != null && (!Array.isArray(source.studentUpdates) || source.studentUpdates.some(entry => !entry || typeof entry.message !== 'string' || typeof entry.occurredAt !== 'string')))) throw invalid();
  const count = source.legacyFileCount;
  if (count != null && (!Number.isSafeInteger(count) || Number(count) < 0)) throw invalid();
  return {
    ...base, description: source.description, incidentDate: source.incidentDate as string | undefined,
    fileIds: (source.fileIds as string[] | undefined) ?? [],
    legacyFileCount: Number(count ?? 0),
    studentUpdates: (source.studentUpdates as PrivateConcern['studentUpdates'] | undefined)?.map(entry => ({ message: entry.message, occurredAt: entry.occurredAt })) ?? [],
  };
}
function id(value: string): string {
  if (!objectId.test(value)) throw new ApiError('A valid concern ID is required.', 'VALIDATION_ERROR');
  return value;
}

export const privateConcernService = {
  async list(page = 1): Promise<ConcernPage> {
    const result = await apiRequest<Envelope>(`/data/harassment-reports?page=${page}&limit=20&sort=createdAt&order=desc`, { authenticated: true });
    const pagination = result.pagination;
    if (!result.success || !Array.isArray(result.data) || !pagination ||
        !Number.isSafeInteger(pagination.page) || !Number.isSafeInteger(pagination.pages) || !Number.isSafeInteger(pagination.total) ||
        pagination.page < 1 || pagination.pages < 0 || pagination.total < 0) throw invalid();
    return { rows: result.data.map(summary), page: pagination.page, pages: pagination.pages, total: pagination.total };
  },
  async get(concernId: string): Promise<PrivateConcern> {
    const result = await apiRequest<Envelope>(`/data/harassment-reports/${id(concernId)}`, { authenticated: true });
    if (!result.success) throw invalid();
    const concern = detail(result.data);
    if (concern._id !== concernId) throw invalid();
    return concern;
  },
  async save(draft: ConcernDraft, existing?: PrivateConcern): Promise<PrivateConcern> {
    const body = {
      category: draft.category, subject: draft.subject.trim(), description: draft.description.trim(),
      ...(existing ? { incidentDate: draft.incidentDate || null } : draft.incidentDate ? { incidentDate: draft.incidentDate } : {}), fileIds: draft.fileIds,
      ...(existing ? { expectedVersion: existing.version } : { isConfidential: true }),
    };
    const result = await apiRequest<Envelope>(`/data/harassment-reports${existing ? `/${id(existing._id)}` : ''}`, {
      authenticated: true, method: existing ? 'PATCH' : 'POST', body,
    });
    if (!result.success) throw invalid();
    const saved = detail(result.data);
    if (existing && saved._id !== existing._id) throw invalid();
    return saved;
  },
};
