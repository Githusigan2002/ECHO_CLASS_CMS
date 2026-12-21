import type { UserRole } from './authService';
import type { ApiRecord } from './resourceService';

export type ResourceAction = 'read' | 'create' | 'update' | 'delete';
const admin: UserRole[] = ['university_admin'];
const academic: UserRole[] = ['university_admin', 'lecturer', 'student'];
const teachers: UserRole[] = ['university_admin', 'lecturer'];
const platform: UserRole[] = ['super_admin'];
type Policy = Record<ResourceAction, readonly UserRole[]>;
const structure: Policy = { read: admin, create: admin, update: admin, delete: admin };
const teaching: Policy = { read: academic, create: teachers, update: teachers, delete: teachers };

// Deny by default. Record-level tenant, assignment and ownership filters apply in addition.
export const resourcePermissions: Record<string, Policy> = {
  universities: { read: ['super_admin', 'university_admin'], create: platform, update: ['super_admin', 'university_admin'], delete: platform },
  faculties: structure, departments: structure, programmes: structure, batches: structure,
  classes: { ...structure, read: academic }, subjects: { ...structure, read: academic },
  timetables: { ...structure, read: academic },
  attendance: teaching, assignments: teaching, practicals: teaching, resources: teaching, grades: teaching,
  'assignment-submissions': { read: academic, create: ['student'], update: academic, delete: [] },
  'practical-submissions': { read: academic, create: ['student'], update: academic, delete: [] },
  feedback: { read: academic, create: ['student'], update: [], delete: [] },
  'harassment-reports': { read: ['university_admin', 'student'], create: ['student'], update: ['university_admin', 'student'], delete: [] },
  announcements: { read: ['super_admin', ...academic], create: ['super_admin', ...teachers], update: ['super_admin', ...teachers], delete: ['super_admin', ...teachers] },
  notifications: { read: ['super_admin', ...academic], create: [], update: ['super_admin', ...academic], delete: [] },
};

export function canResourceAction(role: UserRole, resource: string, action: ResourceAction): boolean {
  if (['students', 'lecturers'].includes(resource)) return role === 'university_admin';
  return Object.hasOwn(resourcePermissions, resource) && resourcePermissions[resource][action].includes(role);
}

export function canEditRecord(role: UserRole, resource: string, item: ApiRecord, userId?: string): boolean {
  if (!canResourceAction(role, resource, 'update') || resource === 'notifications') return false;
  if (role === 'student' && resource === 'harassment-reports' && item.status !== 'submitted') return false;
  if (role === 'student' && resource.endsWith('-submissions') && (item.status === 'graded' || item.submissionLocked)) return false;
  if (resource === 'announcements' && role !== 'super_admin') {
    const creator = item.createdByUserId && typeof item.createdByUserId === 'object' ? (item.createdByUserId as ApiRecord)._id : item.createdByUserId;
    if (!item.universityId || creator !== userId) return false;
  }
  return true;
}
