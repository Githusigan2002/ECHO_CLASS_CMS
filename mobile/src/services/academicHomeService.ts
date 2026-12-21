import { ApiError, apiRequest } from '@/api/client';

export type Weekday = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
export const weekdays: Weekday[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

type NamedReference = string | { _id?: string; name?: string; code?: string } | null;

export interface TimetableRow {
  _id: string;
  day: Weekday;
  startTime?: string;
  endTime?: string;
  room?: string;
  classId?: NamedReference;
  subjectId?: NamedReference;
  lecturerId?: NamedReference;
  validFrom?: string;
  validUntil?: string;
  isActive?: boolean;
}

export interface SummaryMetric {
  total: number;
  upcoming: number;
  unread: number;
  statuses: Record<string, number>;
  preview: Record<string, unknown>[];
}

export interface HomeSummary {
  timetables: SummaryMetric;
  assignments: SummaryMetric;
  notifications: SummaryMetric;
  assignmentSubmissions?: SummaryMetric;
  practicalSubmissions?: SummaryMetric;
}

export interface TimetablePage {
  rows: TimetableRow[];
  page: number;
  pages: number;
  total: number;
}

interface Envelope<T> { success: boolean; data: T }

function metric(value: unknown): SummaryMetric {
  if (!value || typeof value !== 'object') throw new ApiError('Invalid dashboard response.', 'SERVER_ERROR');
  const row = value as Record<string, unknown>;
  if (!Number.isSafeInteger(row.total) || !Number.isSafeInteger(row.upcoming) || !Number.isSafeInteger(row.unread) || !Array.isArray(row.preview)) {
    throw new ApiError('Invalid dashboard response.', 'SERVER_ERROR');
  }
  const statuses = row.statuses;
  if (!statuses || typeof statuses !== 'object' || Array.isArray(statuses)) throw new ApiError('Invalid dashboard response.', 'SERVER_ERROR');
  return { total: row.total as number, upcoming: row.upcoming as number, unread: row.unread as number, statuses: statuses as Record<string, number>, preview: row.preview as Record<string, unknown>[] };
}

export function referenceName(value: NamedReference | undefined, fallback: string): string {
  if (value && typeof value === 'object') return value.name || value.code || fallback;
  return fallback;
}

export const academicHomeService = {
  async policyTimeZone(): Promise<string | null> {
    const response = await apiRequest<Envelope<{ timeZone: string | null }>>('/academic/policy', { authenticated: true });
    if (!response.success || !response.data || (response.data.timeZone !== null && typeof response.data.timeZone !== 'string')) throw new ApiError('Invalid academic policy response.', 'SERVER_ERROR');
    return response.data.timeZone;
  },

  async summary(day: Weekday, lecturer: boolean): Promise<HomeSummary> {
    const resources = lecturer ? 'timetables,assignments,notifications,assignment-submissions,practical-submissions' : 'timetables,assignments,notifications';
    const response = await apiRequest<Envelope<Record<string, unknown>>>(`/data/summary?resources=${resources}&day=${day}`, { authenticated: true });
    if (!response.success || !response.data) throw new ApiError('Invalid dashboard response.', 'SERVER_ERROR');
    return {
      timetables: metric(response.data.timetables), assignments: metric(response.data.assignments), notifications: metric(response.data.notifications),
      ...(lecturer ? { assignmentSubmissions: metric(response.data['assignment-submissions']), practicalSubmissions: metric(response.data['practical-submissions']) } : {}),
    };
  },

  async timetable(day: Weekday, page = 1): Promise<TimetablePage> {
    const response = await apiRequest<Envelope<unknown> & { pagination?: { page: number; pages: number; total: number } }>(
      `/data/timetables?day=${day}&page=${page}&limit=20&sort=startTime&order=asc`, { authenticated: true },
    );
    if (!response.success || !Array.isArray(response.data) || !response.pagination || !Number.isSafeInteger(response.pagination.pages)) throw new ApiError('Invalid timetable response.', 'SERVER_ERROR');
    return { rows: response.data as TimetableRow[], page: response.pagination.page, pages: response.pagination.pages, total: response.pagination.total };
  },
};
