import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from './authMiddleware.js';
import type { UserRole } from '../models/User.js';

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

export class AccessDenied extends Error {
  constructor(message = 'This record is unavailable or you do not have permission to access it.') { super(message); }
}

export class RequestError extends Error {
  constructor(public readonly status: 400 | 409 | 413 | 415 | 422 | 429 | 503, message: string, public readonly fields?: Record<string, string>) { super(message); }
}

export function requireResourcePermission(req: AuthenticatedRequest, res: Response, action: ResourceAction): boolean {
  if (!req.user) { res.status(401).json({ success: false, message: 'Authentication is required.' }); return false; }
  const name = String(req.params.resource);
  if (!Object.hasOwn(resourcePermissions, name)) { res.status(404).json({ success: false, message: 'Unknown resource.' }); return false; }
  if (!resourcePermissions[name][action].includes(req.user.role) || (req.user.role !== 'super_admin' && !req.user.universityId)) {
    res.status(403).json({ success: false, message: 'You do not have permission to perform this action.' }); return false;
  }
  return true;
}

export function authorizeResource(action: ResourceAction) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => { if (requireResourcePermission(req, res, action)) next(); };
}

export function authorizePeople(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user) { res.status(401).json({ success: false, message: 'Authentication is required.' }); return; }
  const type = String(req.params.type);
  const allowed = req.user.role === 'super_admin' ? ['super-admins', 'university-admins'] : req.user.role === 'university_admin' && req.user.universityId ? ['students', 'lecturers'] : [];
  if (!allowed.includes(type)) { res.status(403).json({ success: false, message: 'You do not have permission to manage these accounts.' }); return; }
  next();
}
