import type { AuthenticatedRequest } from './authMiddleware.js';
import { AccessDenied } from './accessControl.js';

const fields: Record<string, string[]> = {
  universities: ['name', 'code', 'email', 'phone', 'address', 'country', 'city', 'website', 'subscriptionPlan', 'maxStudents', 'status'],
  faculties: ['name', 'code'], departments: ['name', 'code', 'facultyId'],
  programmes: ['name', 'code', 'departmentId', 'durationYears'], batches: ['name', 'courseId', 'academicYear'],
  classes: ['name', 'batchId', 'semester'], subjects: ['name', 'code', 'courseId', 'semester', 'credits'],
  timetables: ['classId', 'subjectId', 'lecturerId', 'day', 'startTime', 'endTime', 'room'],
  attendance: ['studentId', 'subjectId', 'lecturerId', 'date', 'status', 'remarks'],
  assignments: ['subjectId', 'classId', 'lecturerId', 'title', 'description', 'dueDate', 'totalMarks', 'status'],
  practicals: ['subjectId', 'classId', 'lecturerId', 'title', 'description', 'instructions', 'dueDate', 'totalMarks', 'status'],
  resources: ['subjectId', 'classId', 'lecturerId', 'title', 'description', 'resourceType', 'fileIds', 'externalUrl', 'isPublished'],
  grades: ['studentId', 'subjectId', 'marks', 'grade', 'feedback', 'status'],
  'assignment-submissions': ['assignmentId', 'fileIds', 'marks', 'feedback', 'status'],
  'practical-submissions': ['practicalExerciseId', 'fileIds', 'submissionText', 'marks', 'feedback', 'status'],
  feedback: ['lecturerId', 'subjectId', 'classId', 'rating', 'teachingQuality', 'communication', 'comments', 'isAnonymous', 'academicYear', 'semester'],
  'harassment-reports': ['category', 'subject', 'description', 'incidentDate', 'fileIds', 'isConfidential', 'status', 'adminNotes'],
  announcements: ['title', 'message', 'targetRoles', 'targetClassId', 'priority', 'publishedAt', 'expiresAt'],
  notifications: ['userId', 'title', 'message', 'type'],
};

export function writeBody(req: AuthenticatedRequest, updating = false): Record<string, any> {
  const resource = String(req.params.resource);
  if (Object.keys(req.body || {}).some(key => key.startsWith('$') || key.includes('.'))) throw new AccessDenied('Update operators and dotted field names are not permitted.');
  let allowed = fields[resource] || [];
  if (resource === 'universities' && req.user!.role === 'university_admin') allowed = ['name', 'email', 'phone', 'address', 'country', 'city', 'website'];
  if (resource === 'harassment-reports' && req.user!.role === 'university_admin') allowed = ['status', 'adminNotes'];
  if (updating && resource.endsWith('-submissions') && req.user!.role !== 'student') allowed = ['marks', 'feedback', 'status'];
  return Object.fromEntries(allowed.filter(key => Object.hasOwn(req.body || {}, key)).map(key => [key, req.body[key]]));
}

export function recordFilter(scope: Record<string, unknown>, id: unknown) { return { $and: [scope, { _id: id }] }; }
