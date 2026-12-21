import { useEffect, useState } from 'react';
import { apiClient, apiErrorMessage } from './apiClient';
import type { ApiRecord, ListParams, PageResult } from './resourceService';

export type TeachingPolicy = { enabled: boolean; timeZone: string | null; attendanceWindowHours: number; enabledAt: string | null; now: string; rosterLimit: number };
export type Allocation = ApiRecord & { classId: ApiRecord; subjectId: ApiRecord; lecturerId: ApiRecord; validFrom: string; validUntil?: string; status: string };
export type Lesson = ApiRecord & { classId: ApiRecord; subjectId: ApiRecord; lecturerId: ApiRecord; startsAt: string; endsAt: string; status: string; version: number; markingDeadline?: string };
export type Roster = { canWrite: boolean; session: Lesson; members: { studentId: string; code: string; name: string; attendance: { status: string; remarks: string } | null }[] };
export type AttendanceSummary = { heldSessions: number; attended: number; excused: number; unmarked: number; denominator: number; percentage: number | null; legacyRecords: number; legacyIncluded: boolean };
export type TeachingPreview = { fingerprint: string; allocationCount: number; timetableRows: number; timeZone: string; attendanceWindowHours: number; issues: { id: string; message: string }[] };
export const academicService = {
  policy: () => apiClient.get<{ data: TeachingPolicy }>('/academic/policy').then(result => result.data.data),
  allocations: (params: ListParams = {}) => apiClient.get<PageResult<Allocation> & { selected: Allocation | null }>('/academic/allocations', { params }).then(result => result.data),
  sessions: (params: ListParams = {}) => apiClient.get<PageResult<Lesson>>('/academic/sessions', { params }).then(result => result.data),
  roster: (id: string) => apiClient.get<{ data: Roster }>(`/academic/sessions/${id}/roster`).then(result => result.data.data),
  summary: () => apiClient.get<{ data: AttendanceSummary }>('/academic/attendance/summary').then(result => result.data.data),
};
export function useTeachingPolicy() {
  const [policy, setPolicy] = useState<TeachingPolicy | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    academicService.policy().then(value => { if (active) { setPolicy(value); setError(''); } }).catch(caught => { if (active) setError(apiErrorMessage(caught)); });
    return () => { active = false; };
  }, [revision]);
  return { policy, error, refresh: () => setRevision(value => value + 1) };
}
