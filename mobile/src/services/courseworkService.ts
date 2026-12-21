import { ApiError, apiRequest } from '@/api/client';

export type TaskKind = 'assignments' | 'practicals';
export type SubmissionKind = 'assignment-submissions' | 'practical-submissions';
type NamedRef = string | { _id: string; name?: string; code?: string } | null;

export interface CourseworkTask {
  _id: string;
  title: string;
  description?: string;
  instructions?: string;
  subjectId?: NamedRef;
  classId?: NamedRef;
  dueDate?: string;
  totalMarks: number;
  status: 'draft' | 'published' | 'closed';
  version: number;
}
export interface CourseworkSubmission {
  _id: string;
  assignmentId?: NamedRef;
  practicalExerciseId?: NamedRef;
  studentName?: string;
  submittedAt?: string;
  status: 'submitted' | 'late' | 'graded';
  fileIds?: string[];
  submissionText?: string;
  version: number;
  submissionLocked?: boolean;
  resultUnavailable?: boolean;
  marks?: number;
  feedback?: string;
  draftAssessment?: { marks: number; feedback: string; reason?: string } | null;
  assessmentHistory?: { version: number; action: string; reason?: string; occurredAt: string }[];
}
export interface SubjectGrade {
  _id: string;
  subjectId?: NamedRef;
  marks?: number;
  grade?: string;
  feedback?: string;
  status: 'published';
  resultUnavailable?: boolean;
}
export interface Page<T> { rows: T[]; page: number; pages: number; total: number }
interface Envelope<T> { success: boolean; data: T }
type PagedEnvelope = Envelope<unknown> & { pagination?: { page: number; pages: number; total: number } };

function pageFrom<T>(response: PagedEnvelope, label: string): Page<T> {
  if (!response.success || !Array.isArray(response.data) || !response.pagination || !Number.isSafeInteger(response.pagination.pages)) throw new ApiError(`Invalid ${label} response.`, 'SERVER_ERROR');
  return { rows: response.data as T[], page: response.pagination.page, pages: response.pagination.pages, total: response.pagination.total };
}

export function taskSubject(ref: NamedRef | undefined): string {
  return ref && typeof ref === 'object' ? ref.name || ref.code || 'Subject' : 'Subject';
}
export const submissionKind = (kind: TaskKind): SubmissionKind => kind === 'assignments' ? 'assignment-submissions' : 'practical-submissions';

export const courseworkService = {
  async createTask(kind: TaskKind, input: { classId: string; subjectId: string; title: string; description: string; instructions?: string; dueDate: string; totalMarks: number }): Promise<CourseworkTask> {
    const response = await apiRequest<Envelope<CourseworkTask>>(`/data/${kind}`, { authenticated: true, method: 'POST', body: { ...input, status: 'draft' } });
    if (!response.success || !response.data?._id || response.data.status !== 'draft' || !Number.isSafeInteger(response.data.version)) throw new ApiError('Draft creation was not confirmed. Refresh before trying again.', 'SERVER_ERROR');
    return response.data;
  },
  async changeTaskState(kind: TaskKind, task: CourseworkTask, status: 'published' | 'closed'): Promise<CourseworkTask> {
    const response = await apiRequest<Envelope<CourseworkTask>>(`/data/${kind}/${encodeURIComponent(task._id)}`, { authenticated: true, method: 'PATCH', body: { status, expectedVersion: task.version } });
    if (!response.success || response.data?._id !== task._id || response.data.status !== status || !Number.isSafeInteger(response.data.version)) throw new ApiError('Task state was not confirmed. Refresh before trying again.', 'SERVER_ERROR');
    return response.data;
  },
  async assess(kind: TaskKind, submission: CourseworkSubmission, input: { action: 'draft'; marks: number; feedback: string; reason?: string } | { action: 'release'; reason?: string }): Promise<CourseworkSubmission> {
    const response = await apiRequest<Envelope<CourseworkSubmission>>(`/coursework/${submissionKind(kind)}/${encodeURIComponent(submission._id)}/assessment`, { authenticated: true, method: 'POST', body: { ...input, expectedVersion: submission.version } });
    if (!response.success || response.data?._id !== submission._id || !Number.isSafeInteger(response.data.version) || response.data.version <= submission.version) throw new ApiError('Assessment action was not confirmed. Refresh the queue before trying again.', 'SERVER_ERROR');
    return response.data;
  },
  async tasks(kind: TaskKind, page = 1): Promise<Page<CourseworkTask>> {
    return pageFrom<CourseworkTask>(await apiRequest<PagedEnvelope>(`/data/${kind}?page=${page}&limit=20&sort=createdAt&order=desc`, { authenticated: true }), 'coursework tasks');
  },
  async task(kind: TaskKind, id: string): Promise<CourseworkTask> {
    const result = await apiRequest<Envelope<CourseworkTask>>(`/data/${kind}/${encodeURIComponent(id)}`, { authenticated: true });
    if (!result.success || !result.data?._id || !result.data.title) throw new ApiError('Invalid coursework task response.', 'SERVER_ERROR');
    return result.data;
  },
  async ownSubmission(kind: TaskKind, taskId: string): Promise<CourseworkSubmission | null> {
    const field = kind === 'assignments' ? 'assignmentId' : 'practicalExerciseId';
    const result = pageFrom<CourseworkSubmission>(await apiRequest<PagedEnvelope>(`/data/${submissionKind(kind)}?${field}=${encodeURIComponent(taskId)}&page=1&limit=2`, { authenticated: true }), 'submission');
    if (result.total > 1) throw new ApiError('More than one current submission was returned.', 'SERVER_ERROR');
    return result.rows[0] ?? null;
  },
  async save(kind: TaskKind, taskId: string, existing: CourseworkSubmission | null, fileIds: string[] | undefined, submissionText?: string): Promise<CourseworkSubmission> {
    const resource = submissionKind(kind);
    const body: Record<string, unknown> = existing ? { expectedVersion: existing.version } : { [kind === 'assignments' ? 'assignmentId' : 'practicalExerciseId']: taskId };
    if (fileIds !== undefined) body.fileIds = fileIds;
    if (kind === 'practicals' && submissionText !== undefined) body.submissionText = submissionText;
    const response = await apiRequest<Envelope<CourseworkSubmission>>(`/data/${resource}${existing ? `/${encodeURIComponent(existing._id)}` : ''}`, {
      authenticated: true, method: existing ? 'PATCH' : 'POST', body,
    });
    if (!response.success || !response.data?._id || !Number.isSafeInteger(response.data.version)) throw new ApiError('Submission receipt was invalid. Refresh your saved work before retrying.', 'SERVER_ERROR');
    return response.data;
  },
  async queue(kind: TaskKind, taskId: string, page = 1): Promise<Page<CourseworkSubmission>> {
    const response = await apiRequest<PagedEnvelope & { resource?: string }>(`/coursework/${kind}/${encodeURIComponent(taskId)}/submissions?page=${page}&limit=20`, { authenticated: true });
    if (response.resource !== submissionKind(kind)) throw new ApiError('Invalid assessment queue response.', 'SERVER_ERROR');
    return pageFrom<CourseworkSubmission>(response, 'assessment queue');
  },
  async grades(page = 1): Promise<Page<SubjectGrade>> {
    return pageFrom<SubjectGrade>(await apiRequest<PagedEnvelope>(`/data/grades?page=${page}&limit=20&sort=createdAt&order=desc`, { authenticated: true }), 'subject grades');
  },
};
