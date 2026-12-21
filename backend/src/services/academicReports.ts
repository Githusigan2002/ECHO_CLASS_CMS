import type { Response } from 'express';
import mongoose from 'mongoose';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { AccessDenied, RequestError } from '../middleware/accessControl.js';
import { roleFilter } from '../middleware/resourceScope.js';
import { assessmentModels, finiteMark } from './coursework.js';
import { academicNow } from './teachingPolicy.js';
import TeachingSession from '../models/TeachingSession.js';
import SessionAttendance from '../models/SessionAttendance.js';
import Student from '../models/Student.js';
import Lecturer from '../models/Lecturer.js';
import Assignment from '../models/Assignment.js';
import PracticalExercise from '../models/PracticalExercise.js';
import Subject from '../models/Subject.js';
import AcademicClass from '../models/AcademicClass.js';
import { instant, localDate } from './academicTime.js';

const maximumRows = 10000;
const columns: Record<string, string[]> = {
  grades: ['studentCode', 'studentName', 'subjectName', 'status', 'marks', 'grade', 'releasedAt', 'needsReview'],
  assessments: ['resource', 'taskTitle', 'studentCode', 'studentName', 'status', 'marks', 'maximumMarks', 'submittedAt', 'releasedAt', 'needsReview'],
  attendance: ['studentCode', 'studentName', 'className', 'subjectName', 'startsAt', 'status'],
};
function parameters(req: AuthenticatedRequest) {
  const allowed = ['page', 'limit', 'classId', 'subjectId', 'studentId', 'taskId', 'from', 'to'];
  for (const [key, value] of Object.entries(req.query)) if (!allowed.includes(key) || typeof value !== 'string') throw new RequestError(400, 'Unsupported report filter.');
  const params: Record<string, any> = {};
  for (const key of ['classId', 'subjectId', 'studentId', 'taskId']) if (req.query[key]) {
    if (!mongoose.isValidObjectId(req.query[key])) throw new RequestError(400, `Invalid ${key}.`);
    params[key] = String(req.query[key]);
  }
  for (const key of ['from', 'to']) if (req.query[key]) {
    const raw = String(req.query[key]);
    params[key] = raw.length === 10 ? new Date(localDate(raw, key) + 'T00:00:00Z') : instant(raw, key);
    if (key === 'to' && raw.length === 10) params[key] = new Date(params[key].getTime() + 86400000 - 1);
  }
  if (params.from && params.to && (params.to < params.from || params.to - params.from > 366 * 86400000)) throw new RequestError(400, 'Choose a report date range of at most 366 days.');
  for (const [key, fallback, maximum] of [['page', 1, 100000], ['limit', 20, 100]] as const) {
    const value = req.query[key] === undefined ? fallback : Number(req.query[key]);
    if (!Number.isSafeInteger(value) || value < 1 || value > maximum) throw new RequestError(400, `Invalid report ${key}.`);
    params[key] = value;
  }
  return params;
}
const dateFilter = (params: Record<string, any>) => params.from || params.to ? { ...(params.from ? { $gte: params.from } : {}), ...(params.to ? { $lte: params.to } : {}) } : null;
function append(rows: Record<string, any>[], row: Record<string, any>) { if (rows.length >= maximumRows) throw new RequestError(413, 'This report exceeds 10000 rows. Narrow the class, subject, student or date filters.'); rows.push(row); }

async function report(req: AuthenticatedRequest) {
  const kind = String(req.params.kind);
  if (!Object.hasOwn(columns, kind) || !req.user?.universityId || !['university_admin', 'lecturer', 'student'].includes(req.user.role)) throw new AccessDenied();
  const params = parameters(req), tenant = { universityId: req.user.universityId }, dates = dateFilter(params), rows: Record<string, any>[] = [];
  if (kind === 'attendance') {
    let visitedSessions = 0;
    const deadline = Date.now() + 20000;
    const filter: Record<string, any> = { ...tenant, status: 'held', ...(dates ? { startsAt: dates } : {}) };
    for (const key of ['classId', 'subjectId']) if (params[key]) filter[key] = params[key];
    let ownStudent: string | undefined;
    if (req.user.role === 'lecturer') { const person = await Lecturer.findOne({ ...tenant, userId: req.user.id, status: 'active' }).select('_id').lean(); if (!person) throw new AccessDenied(); filter.lecturerId = person._id; }
    if (req.user.role === 'student') { const person = await Student.findOne({ ...tenant, userId: req.user.id }).select('_id').lean(); if (!person) throw new AccessDenied(); ownStudent = String(person._id); filter['roster.studentId'] = person._id; }
    for await (const lesson of TeachingSession.find(filter).select('_id classId subjectId startsAt roster').sort({ startsAt: 1, _id: 1 }).limit(maximumRows + 1).lean().cursor()) {
      if (++visitedSessions > maximumRows) throw new RequestError(413, 'Narrow the attendance report filters.');
      if (Date.now() > deadline) throw new RequestError(503, 'The report time limit was reached. Narrow the filters and retry.');
      const entries = await SessionAttendance.find({ ...tenant, sessionId: lesson._id }).select('studentId status').lean();
      const statuses = new Map(entries.map(entry => [String(entry.studentId), entry.status]));
      for (const member of lesson.roster) if ((!ownStudent || String(member.studentId) === ownStudent) && (!params.studentId || String(member.studentId) === params.studentId)) append(rows, { sessionId: String(lesson._id), studentId: String(member.studentId), studentCode: member.code, studentName: member.name, classId: String(lesson.classId), subjectId: String(lesson.subjectId), startsAt: lesson.startsAt, status: statuses.get(String(member.studentId)) || 'not_recorded' });
    }
  } else {
    for (const resource of kind === 'grades' ? ['grades'] : ['assignment-submissions', 'practical-submissions']) {
      const scoped = Object.create(req) as AuthenticatedRequest; scoped.params = { resource };
      const filters: Record<string, any> = {};
      if (params.studentId) filters.studentId = params.studentId;
      if (params.classId) filters.studentId = { $in: (await Student.find({ ...tenant, classId: params.classId, ...(params.studentId ? { _id: params.studentId } : {}) }).select('_id').lean()).map(student => student._id) };
      if (dates) filters[resource === 'grades' ? 'releasedAt' : 'submittedAt'] = dates;
      const child = resource !== 'grades', field = resource === 'assignment-submissions' ? 'assignmentId' : 'practicalExerciseId', taskModel: any = resource === 'assignment-submissions' ? Assignment : PracticalExercise;
      let taskMap = new Map<string, any>();
      if (child) {
        const taskScope: Record<string, any> = { ...tenant, ...(params.classId ? { classId: params.classId } : {}), ...(params.subjectId ? { subjectId: params.subjectId } : {}), ...(params.taskId ? { _id: params.taskId } : {}) };
        const taskRows = await taskModel.find(taskScope).select('_id totalMarks title').limit(maximumRows + 1).lean();
        if (taskRows.length > maximumRows) throw new RequestError(413, 'Narrow the report filters.');
        taskMap = new Map(taskRows.map((row: any) => [String(row._id), row])); filters[field] = { $in: taskRows.map((row: any) => row._id) };
      } else if (params.subjectId) filters.subjectId = params.subjectId;
      const scope = { $and: [await roleFilter(scoped), filters] };
      for await (const item of assessmentModels[resource].find(scope).select('_id studentId subjectId assignmentId practicalExerciseId status marks grade submittedAt releasedAt').sort({ _id: 1 }).limit(maximumRows + 1).lean().cursor()) {
        const maximum = child ? taskMap.get(String(item[field]))?.totalMarks : 100;
        const released = item.status === (child ? 'graded' : 'published');
        const validMaximum = typeof maximum === 'number' && Number.isFinite(maximum) && maximum > 0;
        const valid = released && validMaximum && finiteMark(item.marks, maximum);
        append(rows, { recordId: String(item._id), studentId: String(item.studentId), ...(child ? { resource, taskId: String(item[field]), taskTitle: taskMap.get(String(item[field]))?.title || 'Task unavailable', maximumMarks: validMaximum ? maximum : null, submittedAt: item.submittedAt || null } : { subjectId: String(item.subjectId), grade: released ? item.grade || '' : '' }), status: item.status, marks: valid ? item.marks : null, releasedAt: item.releasedAt || null, needsReview: released && !valid });
      }
    }
  }
  const ids = (key: string) => [...new Set(rows.map(row => row[key]).filter(Boolean))];
  const [students, subjects, classes] = await Promise.all([
    kind === 'attendance' ? [] : Student.find({ ...tenant, _id: { $in: ids('studentId') } }).select('studentId userId').populate({ path: 'userId', select: 'firstName lastName', match: tenant }).lean(),
    Subject.find({ ...tenant, _id: { $in: ids('subjectId') } }).select('name code').lean(),
    AcademicClass.find({ ...tenant, _id: { $in: ids('classId') } }).select('name').lean(),
  ]);
  const studentMap = new Map(students.map((student: any) => [String(student._id), { code: student.studentId, name: [student.userId?.firstName, student.userId?.lastName].filter(Boolean).join(' ') }]));
  const subjectMap = new Map(subjects.map(subject => [String(subject._id), `${subject.code} - ${subject.name}`])), classMap = new Map(classes.map(row => [String(row._id), row.name]));
  for (const row of rows) { if (kind !== 'attendance') { row.studentCode = studentMap.get(row.studentId)?.code || 'Unavailable'; row.studentName = studentMap.get(row.studentId)?.name || 'Name unavailable'; } row.subjectName = subjectMap.get(row.subjectId) || 'Subject unavailable'; row.className = classMap.get(row.classId) || 'Class unavailable'; }
  const numeric = rows.filter(row => typeof row.marks === 'number');
  const attended = rows.filter(row => ['present', 'late'].includes(row.status)).length, excused = rows.filter(row => row.status === 'excused').length, unmarked = rows.filter(row => row.status === 'not_recorded').length;
  return { kind, columns: columns[kind], rows, params, summary: kind === 'attendance' ? { total: rows.length, attended, excused, unmarked, denominator: rows.length - excused, percentage: !unmarked && rows.length > excused ? attended / (rows.length - excused) * 100 : null, legacyIncluded: false } : { total: rows.length, releasedMarks: numeric.length, averageMark: kind === 'grades' && numeric.length ? numeric.reduce((sum, row) => sum + row.marks, 0) / numeric.length : null, needsReview: rows.filter(row => row.needsReview).length, draftMarksIncluded: false }, generatedAt: academicNow(req).toISOString() };
}
export async function academicReport(req: AuthenticatedRequest, res: Response) {
  const result = await report(req), { page, limit } = result.params;
  res.set('Cache-Control', 'no-store').json({ success: true, data: result.rows.slice((page - 1) * limit, page * limit), columns: result.columns, summary: result.summary, generatedAt: result.generatedAt, pagination: { page, limit, total: result.rows.length, pages: Math.ceil(result.rows.length / limit) } });
}
export function csvCell(value: unknown): string {
  let text = value instanceof Date ? value.toISOString() : value == null ? '' : String(value);
  if (/^[\s\u0000]*[=+@\-\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
export async function exportAcademicReport(req: AuthenticatedRequest, res: Response) {
  const result = await report(req);
  const csv = [result.columns, ...result.rows.map(row => result.columns.map(key => row[key]))].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
  res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="academic-${result.kind}.csv"` }).send(csv);
}
