import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { AccessDenied, RequestError, resourcePermissions } from '../middleware/accessControl.js';
import { roleFilter, scopedPopulation } from '../middleware/resourceScope.js';
import { resources } from './resourceController.js';
import Student from '../models/Student.js';
import Lecturer from '../models/Lecturer.js';
import { finiteMark, visibleCoursework } from '../services/coursework.js';

// Counts/charts are computed on the server, with bounded actual-record previews.
// The cursor projects only the fields needed by the requested metric.
export async function dashboardSummary(req: AuthenticatedRequest, res: Response) {
  if (typeof req.query.resources !== 'string' || Object.keys(req.query).some(key => !['resources', 'day'].includes(key))) throw new RequestError(400, 'A resource list is required.');
  if (req.query.day !== undefined && (typeof req.query.day !== 'string' || !['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].includes(req.query.day))) throw new RequestError(400, 'Invalid weekday.');
  const names = [...new Set(req.query.resources.split(','))];
  if (names.length > 12 || names.some(name => name === 'harassment-reports' || (!resources[name] && !['students', 'lecturers'].includes(name)))) throw new RequestError(400, 'Unsupported summary resource.');
  for (const name of names) {
    if (['students', 'lecturers'].includes(name) ? req.user!.role !== 'university_admin' : !resourcePermissions[name]?.read.includes(req.user!.role)) throw new AccessDenied();
  }
  const result: Record<string, unknown> = Object.create(null);
  const now = new Date();
  for (const name of names) {
    const request = { app: req.app, user: req.user, params: { resource: name } } as unknown as AuthenticatedRequest;
    const config = resources[name];
    const model = name === 'students' ? Student : name === 'lecturers' ? Lecturer : config.model;
    const scope = config ? await roleFilter(request) : { universityId: req.user!.universityId };
    const total = await model.countDocuments(scope);
    const statuses: Record<string, number> = Object.create(null);
    const months: Record<string, number> = Object.create(null);
    const days: Record<string, number> = Object.create(null);
    const countries: Record<string, number> = Object.create(null);
    const plans: Record<string, number> = Object.create(null);
    let unread = 0, marksTotal = 0, marksCount = 0, undated = 0, upcoming = 0;
    const dateField = name === 'students' ? 'enrollmentDate' : name.endsWith('-submissions') ? 'submittedAt' : 'createdAt';
    for await (const item of model.find(scope).select(`status marks isRead dueDate country subscriptionPlan ${dateField}`).lean().cursor()) {
      const row = item as any;
      if (row.status) statuses[row.status] = (statuses[row.status] || 0) + 1;
      if (row.isRead === false) unread++;
      if (row.status === 'published' && finiteMark(row.marks, 100)) { marksTotal += row.marks; marksCount++; }
      if (row.status === 'published' && row.dueDate && new Date(row.dueDate) >= now) upcoming++;
      if (row.country?.trim()) countries[row.country.trim()] = (countries[row.country.trim()] || 0) + 1;
      if (row.subscriptionPlan) plans[row.subscriptionPlan] = (plans[row.subscriptionPlan] || 0) + 1;
      const date = row[dateField] && new Date(row[dateField]);
      if (!date || Number.isNaN(date.getTime())) { undated++; continue; }
      // UTC keys are explicit; clients label these series in UTC too.
      const key = date.toISOString();
      if (date >= new Date(Date.UTC(now.getUTCFullYear() - 1, now.getUTCMonth(), 1))) months[key.slice(0, 7)] = (months[key.slice(0, 7)] || 0) + 1;
      if (date >= new Date(now.getTime() - 8 * 86400000)) days[key.slice(0, 10)] = (days[key.slice(0, 10)] || 0) + 1;
    }
    let previewScope: any = scope;
    let sort: any = { createdAt: -1, _id: -1 };
    if (['assignments', 'practicals'].includes(name)) { previewScope = { $and: [scope, { status: 'published', dueDate: { $gte: now } }] }; sort = { dueDate: 1, _id: 1 }; }
    if (name.endsWith('-submissions')) { previewScope = { $and: [scope, { status: { $in: ['submitted', 'late'] } }] }; sort = { submittedAt: 1, _id: 1 }; }
    if (name === 'timetables') { previewScope = { $and: [scope, { day: req.query.day || now.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }) }] }; sort = { startTime: 1, _id: 1 }; }
    const projections: Record<string, string> = {
      universities: 'name code email country city status subscriptionPlan createdAt',
      grades: 'subjectId marks grade status createdAt',
      announcements: 'title message priority createdAt', notifications: 'title message isRead createdAt',
      timetables: 'classId subjectId day startTime endTime room',
      assignments: 'title subjectId dueDate status', practicals: 'title subjectId dueDate status',
      'assignment-submissions': 'assignmentId studentId submittedAt status', 'practical-submissions': 'practicalExerciseId studentId submittedAt status',
    };
    if (name === 'notifications') previewScope = { $and: [scope, { isRead: false }] };
    const preview = projections[name] ? await model.find(previewScope).select(projections[name]).populate(scopedPopulation(request, (config.populate || []).filter(path => projections[name].split(' ').includes(path)))).sort(sort).limit(8).lean() : [];
    const attention = name === 'universities' ? await model.find({ status: { $in: ['pending', 'suspended'] } }).select(projections[name]).sort({ createdAt: -1, _id: -1 }).limit(4).lean() : [];
    result[name] = { total, statuses, unread, upcoming, averageMark: marksCount ? marksTotal / marksCount : null, marksCount, undated, months, days, countries, plans, preview: preview.map((row: any) => visibleCoursework(request, row, name)), attention };
  }
  res.set('Cache-Control', 'no-store').json({ success: true, data: result, timezone: 'UTC' });
}
