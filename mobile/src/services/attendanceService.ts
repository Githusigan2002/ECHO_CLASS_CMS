import { ApiError, apiRequest } from '@/api/client';

type Ref = string | { _id: string; name?: string; code?: string; lecturerId?: string } | null;

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';
export interface TeachingSession {
  _id: string;
  classId: Ref;
  subjectId: Ref;
  lecturerId: Ref;
  allocationId: string;
  startsAt: string;
  endsAt: string;
  timeZone: string;
  room?: string;
  status: 'scheduled' | 'held' | 'cancelled';
  version: number;
  attendanceSavedAt?: string | null;
  markingDeadline?: string | null;
}
export interface AttendanceEntry { studentId: string; status: AttendanceStatus; remarks: string; updatedAt?: string }
export interface RosterMember { studentId: string; code: string; name: string; attendance: AttendanceEntry | null }
export interface Roster { canWrite: boolean; session: TeachingSession; members: RosterMember[] }
export interface StudentSummary { heldSessions: number; attended: number; excused: number; unmarked: number; denominator: number; percentage: number | null; legacyRecords: number; legacyIncluded: boolean }
export interface Allocation { _id: string; classId: Ref; subjectId: Ref; status: string; validFrom: string; validUntil?: string | null }
export interface Revision { _id: string; studentId: string; previousStatus: string; status: string; reason: string; occurredAt: string; remarks?: string }
export interface Page<T> { rows: T[]; page: number; pages: number; total: number }
interface Envelope<T> { success: boolean; data: T }
type PagedEnvelope = Envelope<unknown> & { pagination?: { page: number; pages: number; total: number } };

function pageFrom<T>(response: PagedEnvelope, label: string): Page<T> {
  if (!response.success || !Array.isArray(response.data) || !response.pagination || !Number.isSafeInteger(response.pagination.pages)) throw new ApiError(`Invalid ${label} response.`, 'SERVER_ERROR');
  return { rows: response.data as T[], page: response.pagination.page, pages: response.pagination.pages, total: response.pagination.total };
}

export function refName(ref: Ref, fallback: string): string {
  if (ref && typeof ref === 'object') return ref.name || ref.code || ref.lecturerId || fallback;
  return fallback;
}

export function sessionWithLabels(session: TeachingSession, listed?: TeachingSession): TeachingSession {
  if (!listed || listed._id !== session._id) return session;
  const labelled = (current: Ref, candidate: Ref): Ref => {
    if (current && typeof current === 'object' && (current.name || current.code || current.lecturerId)) return current;
    const currentId = typeof current === 'string' ? current : current?._id;
    return currentId && candidate && typeof candidate === 'object' && candidate._id === currentId ? candidate : current;
  };
  return { ...session, classId: labelled(session.classId, listed.classId), subjectId: labelled(session.subjectId, listed.subjectId), lecturerId: labelled(session.lecturerId, listed.lecturerId) };
}

export const attendanceService = {
  async summary(): Promise<StudentSummary> {
    const response = await apiRequest<Envelope<StudentSummary>>('/academic/attendance/summary', { authenticated: true });
    if (!response.success || !response.data || !Number.isSafeInteger(response.data.heldSessions)) throw new ApiError('Invalid attendance summary.', 'SERVER_ERROR');
    return response.data;
  },
  async sessions(page = 1): Promise<Page<TeachingSession>> {
    return pageFrom<TeachingSession>(await apiRequest<PagedEnvelope>(`/academic/sessions?page=${page}&limit=20&sort=startsAt&order=desc`, { authenticated: true }), 'sessions');
  },
  async allocations(page = 1): Promise<Page<Allocation>> {
    return pageFrom<Allocation>(await apiRequest<PagedEnvelope>(`/academic/allocations?page=${page}&limit=20&sort=createdAt&order=desc&status=active`, { authenticated: true }), 'allocations');
  },
  async roster(id: string): Promise<Roster> {
    const response = await apiRequest<Envelope<Roster>>(`/academic/sessions/${encodeURIComponent(id)}/roster`, { authenticated: true });
    if (!response.success || !response.data || !Array.isArray(response.data.members) || !Number.isSafeInteger(response.data.session?.version)) throw new ApiError('Invalid session roster.', 'SERVER_ERROR');
    return response.data;
  },
  async history(id: string, page = 1): Promise<Page<Revision>> {
    return pageFrom<Revision>(await apiRequest<PagedEnvelope>(`/academic/sessions/${encodeURIComponent(id)}/history?page=${page}&limit=20`, { authenticated: true }), 'attendance history');
  },
  async create(allocationId: string, date: string, startTime: string, endTime: string, room: string): Promise<TeachingSession> {
    const response = await apiRequest<Envelope<TeachingSession>>('/academic/sessions', { authenticated: true, method: 'POST', body: { allocationId, date, startTime, endTime, room } });
    if (!response.success || !response.data?._id) throw new ApiError('Session creation was not confirmed. Refresh sessions before trying again.', 'SERVER_ERROR');
    return response.data;
  },
  async state(id: string, status: 'held' | 'cancelled', expectedVersion: number, reason: string): Promise<void> {
    const response = await apiRequest<Envelope<unknown>>(`/academic/sessions/${encodeURIComponent(id)}/state`, { authenticated: true, method: 'PATCH', body: { status, expectedVersion, reason } });
    if (!response.success) throw new ApiError('Session change was not confirmed. Refresh before trying again.', 'SERVER_ERROR');
  },
  async save(id: string, expectedVersion: number, entries: AttendanceEntry[], reason?: string): Promise<{ version: number; saved: number }> {
    const response = await apiRequest<Envelope<{ version: number; saved: number }>>(`/academic/sessions/${encodeURIComponent(id)}/roster`, {
      authenticated: true, method: 'PUT', body: { entries: entries.map(({ studentId, status, remarks }) => ({ studentId, status, remarks })), expectedVersion, ...(reason ? { reason } : {}) },
    });
    if (!response.success || !response.data || !Number.isSafeInteger(response.data.version) || response.data.saved !== entries.length) throw new ApiError('Attendance save was not confirmed. Refresh the roster before trying again.', 'SERVER_ERROR');
    return response.data;
  },
};
