import { ApiError, apiRequest } from '@/api/client';

export type ReportKind = 'attendance' | 'assessments' | 'grades';
export interface ReportPage {
  rows: Record<string, string | number | boolean | null>[];
  columns: string[];
  page: number;
  pages: number;
  total: number;
  generatedAt: string;
  summary: { total: number; draftMarksIncluded?: boolean; needsReview?: number; percentage?: number | null };
}
type Envelope = { success: boolean; data: unknown; columns?: unknown; pagination?: { page: number; pages: number; total: number }; generatedAt?: unknown; summary?: unknown };
const allowedColumns: Record<ReportKind, string[]> = {
  attendance: ['studentCode', 'studentName', 'className', 'subjectName', 'startsAt', 'status'],
  assessments: ['resource', 'taskTitle', 'studentCode', 'studentName', 'status', 'marks', 'maximumMarks', 'submittedAt', 'releasedAt', 'needsReview'],
  grades: ['studentCode', 'studentName', 'subjectName', 'status', 'marks', 'grade', 'releasedAt', 'needsReview'],
};
export const academicReportService = {
  async page(kind: ReportKind, page = 1, from?: string, to?: string): Promise<ReportPage> {
    if (!Number.isSafeInteger(page) || page < 1) throw new ApiError('Invalid report page.', 'VALIDATION_ERROR');
    const params = new URLSearchParams({ page: String(page), limit: '20' });
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const result = await apiRequest<Envelope>(`/coursework/reports/${kind}?${params.toString()}`, { authenticated: true });
    if (!result.success || !Array.isArray(result.data) || !Array.isArray(result.columns) ||
        result.columns.length !== allowedColumns[kind].length || result.columns.some((column, index) => column !== allowedColumns[kind][index]) ||
        !result.pagination || !Number.isSafeInteger(result.pagination.page) || !Number.isSafeInteger(result.pagination.pages) || !Number.isSafeInteger(result.pagination.total) ||
        typeof result.generatedAt !== 'string' || !result.summary || typeof result.summary !== 'object') throw new ApiError('Invalid academic report response.', 'SERVER_ERROR');
    const rows = result.data.map(value => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ApiError('Invalid academic report row.', 'SERVER_ERROR');
      const source = value as Record<string, unknown>;
      return Object.fromEntries(allowedColumns[kind].map(column => {
        const cell = source[column];
        if (cell !== null && cell !== undefined && !['string', 'number', 'boolean'].includes(typeof cell)) throw new ApiError('Invalid academic report value.', 'SERVER_ERROR');
        return [column, cell ?? null];
      })) as ReportPage['rows'][number];
    });
    return { rows, columns: allowedColumns[kind], page: result.pagination.page, pages: result.pagination.pages, total: result.pagination.total, generatedAt: result.generatedAt, summary: result.summary as ReportPage['summary'] };
  },
};
