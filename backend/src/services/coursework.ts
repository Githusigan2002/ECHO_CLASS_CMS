import mongoose, { type ClientSession } from 'mongoose';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { AccessDenied, RequestError } from '../middleware/accessControl.js';
import { roleFilter, scopedPopulation } from '../middleware/resourceScope.js';
import { academicNow, hasTeachingPair } from './teachingPolicy.js';
import { instant, localDate } from './academicTime.js';
import { lockAcademicScope } from './academicIntegrity.js';
import { recordAudit } from './audit.js';
import { queueCommunication } from './communications.js';
import Assignment from '../models/Assignment.js';
import PracticalExercise from '../models/PracticalExercise.js';
import AssignmentSubmission from '../models/AssignmentSubmission.js';
import PracticalSubmission from '../models/PracticalSubmission.js';
import Grade from '../models/Grade.js';
import Student from '../models/Student.js';
import Subject from '../models/Subject.js';
import AcademicClass from '../models/AcademicClass.js';

export const courseworkNames = ['assignments', 'practicals', 'assignment-submissions', 'practical-submissions', 'grades', 'resources'];
export const assessmentModels: Record<string, any> = { 'assignment-submissions': AssignmentSubmission, 'practical-submissions': PracticalSubmission, grades: Grade };
export function finiteMark(value: unknown, maximum: number): value is number { return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= maximum; }
export function requireVersion(input: unknown, existing: any) {
  if (!Number.isSafeInteger(input) || Number(input) < 0 || Number(input) !== Number(existing.version || 0)) throw new RequestError(409, 'This record changed or its version is missing. Refresh before saving.');
}
function text(value: unknown, label: string, maximum: number, required = false): string {
  if (value === undefined && !required) return '';
  if (typeof value !== 'string' || value.trim().length > maximum || required && !value.trim()) throw new RequestError(400, `${label} must contain ${required ? 'nonempty text and ' : ''}at most ${maximum} characters.`);
  return value.trim();
}
export function visibleCoursework(req: AuthenticatedRequest, item: Record<string, any>, resource = String(req.params.resource)) {
  const value = { ...item };
  if (courseworkNames.includes(resource)) value.version = Number(value.version || 0);
  if (req.user?.role === 'student') {
    if (resource.endsWith('-submissions')) value.submissionLocked = Boolean(value.assessedAt || value.draftAssessment || value.status === 'graded');
    for (const key of ['draftAssessment', 'assessmentHistory', 'assessedAt', 'releasedByUserId']) delete value[key];
    if (resource.endsWith('-submissions') && value.status !== 'graded') { delete value.marks; delete value.feedback; }
  }
  const task = resource === 'assignment-submissions' ? value.assignmentId : value.practicalExerciseId;
  const maximum = resource === 'grades' ? 100 : task && typeof task === 'object' && typeof task.totalMarks === 'number' ? task.totalMarks : Number.MAX_VALUE;
  if ((resource === 'grades' || resource.endsWith('-submissions')) && value.marks != null && !finiteMark(value.marks, maximum)) { delete value.marks; value.resultUnavailable = true; }
  return value;
}

// Invoked by the generic compatibility writer, inside its existing audited transaction.
export async function prepareCourseworkWrite(req: AuthenticatedRequest, body: Record<string, any>, existing: any, session: ClientSession) {
  const resource = String(req.params.resource);
  if (!courseworkNames.includes(resource)) return;
  const combined = { ...existing, ...body }, now = academicNow(req);
  if (existing) { requireVersion(req.body.expectedVersion, existing); body.version = Number(existing.version || 0) + 1; }
  else body.version = 0;
  if (['assignments', 'practicals'].includes(resource)) {
    body.title = text(combined.title, 'Title', 300, true);
    if (!finiteMark(combined.totalMarks, 1000000) || combined.totalMarks <= 0) throw new RequestError(400, 'Total marks must be a finite positive number no greater than 1000000.');
    const due = combined.dueDate instanceof Date ? combined.dueDate : typeof combined.dueDate === 'string' && combined.dueDate.length === 10 ? new Date(localDate(combined.dueDate, 'dueDate') + 'T00:00:00Z') : instant(combined.dueDate, 'dueDate');
    if (!combined.dueDate || Number.isNaN(due.getTime())) throw new RequestError(400, 'A valid due date is required.');
    body.dueDate = due;
    const state = combined.status || 'draft';
    if (!['draft', 'published', 'closed'].includes(state)) throw new RequestError(400, 'Invalid coursework state.');
    if (!existing && state !== 'draft') throw new RequestError(400, 'Create a draft first, then explicitly publish the task.');
    if (existing && state !== existing.status && !({ draft: ['published'], published: ['closed'], closed: ['published'] } as Record<string, string[]>)[existing.status]?.includes(state)) throw new RequestError(409, 'That coursework state transition is not permitted.');
    if (existing) {
      const model: any = resource === 'assignments' ? AssignmentSubmission : PracticalSubmission, field = resource === 'assignments' ? 'assignmentId' : 'practicalExerciseId';
      const hasWork = await model.findOne({ universityId: req.user!.universityId, [field]: existing._id }, null, { session }).select('_id').lean();
      if (existing.status !== 'draft' || hasWork) for (const key of ['classId', 'subjectId', 'lecturerId']) if (String(combined[key]) !== String(existing[key])) throw new RequestError(409, 'Published coursework keeps its original teaching target.');
      if (hasWork && combined.totalMarks !== existing.totalMarks) throw new RequestError(409, 'Maximum marks cannot change after work has been submitted.');
    }
    if (state === 'published' && existing?.status !== 'published') body.publishedAt = now;
    if (state === 'closed' && existing?.status !== 'closed') body.closedAt = now;
    body.status = state;
    if (req.user!.role === 'university_admin' && !await hasTeachingPair(req, { classId: combined.classId, subjectId: combined.subjectId, lecturerId: combined.lecturerId })) throw new AccessDenied('Coursework requires a current teaching allocation.');
  }
  if (resource.endsWith('-submissions')) {
    if (req.user!.role !== 'student') throw new RequestError(409, 'Use the assessment workflow to save a draft or release a result.');
    if (existing?.status === 'graded' || existing?.assessedAt || existing?.draftAssessment) throw new RequestError(409, 'Assessed work is locked. Ask your lecturer for a correction.');
    const meaningfulText = resource === 'practical-submissions' && typeof combined.submissionText === 'string' && combined.submissionText.trim();
    if ((!Array.isArray(combined.fileIds) || !combined.fileIds.length) && !meaningfulText) throw new RequestError(400, resource === 'practical-submissions' ? 'Upload a private file or provide nonempty submission text.' : 'Upload a private coursework file.');
    if (resource === 'practical-submissions') body.submissionText = text(combined.submissionText, 'Submission text', 50000);
    const field = resource === 'assignment-submissions' ? 'assignmentId' : 'practicalExerciseId', model: any = resource === 'assignment-submissions' ? Assignment : PracticalExercise;
    const task = await model.findOne({ _id: combined[field], universityId: req.user!.universityId }, null, { session }).lean();
    if (!task || task.status !== 'published') throw new AccessDenied('This task is not open for submissions.');
    const student = await Student.findOne({ _id: combined.studentId, universityId: req.user!.universityId, userId: req.user!.id, status: 'active', classId: task.classId }, null, { session }).select('_id').lean();
    if (!student || !await hasTeachingPair(req, { classId: task.classId, subjectId: task.subjectId, lecturerId: task.lecturerId })) throw new AccessDenied('This task does not have an eligible current teaching allocation.');
    if (!existing && await assessmentModels[resource].findOne({ universityId: req.user!.universityId, [field]: combined[field], studentId: combined.studentId }, null, { session }).select('_id').lean()) throw new RequestError(409, 'You already submitted this task. Open your submission to replace unassessed work.');
    body.submittedAt = now; body.status = task.dueDate && new Date(task.dueDate) < now ? 'late' : 'submitted';
  }
  if (resource === 'grades') {
    if (existing) throw new RequestError(409, 'Use the assessment workflow for subject grade drafts, release and correction.');
    if (combined.status && combined.status !== 'draft') throw new RequestError(400, 'Create a draft subject grade, then explicitly release it.');
    if (!finiteMark(combined.marks, 100)) throw new RequestError(400, 'Subject marks must be a finite number between 0 and 100.');
    body.grade = text(combined.grade, 'Letter grade', 20); body.feedback = text(combined.feedback, 'Feedback', 10000); body.status = 'draft';
    body.assessedAt = now;
  }
  if (resource === 'resources') {
    if (Object.hasOwn(body, 'isPublished') && typeof body.isPublished !== 'boolean') throw new RequestError(400, 'Resource publication must be true or false.');
    body.title = text(combined.title, 'Title', 300, true);
    if ((!Array.isArray(combined.fileIds) || !combined.fileIds.length) && !combined.externalUrl && !existing?.fileUrl) throw new RequestError(400, 'Upload a private file or provide a public learning-resource link.');
    if (existing) for (const key of ['classId', 'subjectId', 'lecturerId']) if (String(combined[key]) !== String(existing[key])) throw new RequestError(409, 'A resource keeps its original teaching target.');
  }
}

export async function assessCoursework(req: AuthenticatedRequest) {
  const resource = String(req.params.resource), model = Object.hasOwn(assessmentModels, String(req.params.resource)) ? assessmentModels[resource] : null;
  if (!model || !['university_admin', 'lecturer'].includes(req.user!.role)) throw new AccessDenied();
  if (!mongoose.isValidObjectId(req.params.id)) throw new RequestError(400, 'Invalid assessment record.');
  if (Object.keys(req.body || {}).some(key => !['action', 'expectedVersion', 'marks', 'feedback', 'grade', 'reason'].includes(key))) throw new RequestError(400, 'Unsupported assessment field.');
  const action = req.body.action;
  if (!['draft', 'release'].includes(action)) throw new RequestError(400, 'Choose draft or release.');
  if (action === 'release' && ['marks', 'feedback', 'grade'].some(key => Object.hasOwn(req.body, key))) throw new RequestError(400, 'Release uses the saved draft. Save changed assessment values before releasing them.');
  const scoped = Object.create(req) as AuthenticatedRequest; scoped.params = { resource, id: String(req.params.id) };
  const session = await mongoose.startSession(); let result: any;
  try { await session.withTransaction(async () => {
    await lockAcademicScope(req.user!.universityId, session, true);
    const filter = { $and: [await roleFilter(scoped), { _id: req.params.id }] };
    const existing = await model.findOne(filter, null, { session }).lean(); if (!existing) throw new AccessDenied();
    requireVersion(req.body.expectedVersion, existing);
    let maximum = 100, subjectId = existing.subjectId;
    if (resource !== 'grades') {
      const taskModel: any = resource === 'assignment-submissions' ? Assignment : PracticalExercise, field = resource === 'assignment-submissions' ? 'assignmentId' : 'practicalExerciseId';
      const task = await taskModel.findOne({ _id: existing[field], universityId: req.user!.universityId }, null, { session }).lean();
      if (!task || !['published', 'closed'].includes(task.status) || !finiteMark(task.totalMarks, 1000000) || task.totalMarks <= 0) throw new RequestError(409, 'The task state or maximum requires review before assessment.');
      if (!await AcademicClass.findOne({ _id: task.classId, universityId: req.user!.universityId }, null, { session }).select('_id').lean()) throw new AccessDenied();
      maximum = task.totalMarks; subjectId = task.subjectId;
    }
    if (!await Student.findOne({ _id: existing.studentId, universityId: req.user!.universityId }, null, { session }).select('_id').lean() || !await Subject.findOne({ _id: subjectId, universityId: req.user!.universityId }, null, { session }).select('_id').lean()) throw new AccessDenied('The assessment has an unavailable academic reference.');
    const released = existing.status === (resource === 'grades' ? 'published' : 'graded');
    const proposed = action === 'draft' ? req.body : existing.draftAssessment ?? (!released && resource === 'grades' ? existing : null);
    if (!proposed || !finiteMark(proposed.marks, maximum)) throw new RequestError(400, `Save a draft mark between 0 and ${maximum} before release.`);
    const reason = text(req.body.reason || proposed.reason, 'Correction reason', 1000);
    if ((released || req.user!.role === 'university_admin') && reason.length < 5) throw new RequestError(400, 'A correction or administrator assessment requires a reason of at least five characters.');
    const feedback = text(proposed.feedback, 'Assessment feedback', 10000), grade = resource === 'grades' ? text(proposed.grade, 'Letter grade', 20) : undefined;
    const version = Number(existing.version || 0) + 1, now = academicNow(req);
    const revision = { version, action: action === 'draft' ? 'draft' : 'released', marks: proposed.marks, feedback, ...(grade === undefined ? {} : { grade }), actorUserId: req.user!.id, reason, occurredAt: now, ...(released ? { previousResult: { marks: existing.marks ?? null, feedback: existing.feedback || '', grade: existing.grade || '', status: existing.status } } : {}) };
    const update: Record<string, any> = { version, assessedAt: existing.assessedAt || now, assessmentHistory: [...(existing.assessmentHistory || []), revision] };
    if (action === 'draft') update.draftAssessment = { marks: proposed.marks, feedback, ...(grade === undefined ? {} : { grade }), reason };
    else Object.assign(update, { marks: proposed.marks, feedback, ...(grade === undefined ? {} : { grade }), status: resource === 'grades' ? 'published' : 'graded', releasedAt: now, releasedByUserId: req.user!.id, draftAssessment: null });
    result = await model.findOneAndUpdate(filter, update, { returnDocument: 'after', runValidators: true, session }).lean();
    if (!result) throw new RequestError(409, 'The assessment changed. Refresh before saving.');
    if (action === 'release') {
      const student = await Student.findOne({ _id: existing.studentId, universityId: req.user!.universityId }, null, { session }).select('userId').lean();
      if (student?.userId) await queueCommunication(req, resource, result, existing, session, 'released', [student.userId]);
    }
    await recordAudit(req, { scope: 'tenant', universityId: req.user!.universityId, action: `${resource}.${released ? 'corrected' : 'saved'}`, resourceType: resource, resourceId: existing._id }, session);
  }); return result; } finally { await session.endSession(); }
}

export async function assessmentQueue(req: AuthenticatedRequest) {
  const resource = String(req.params.resource);
  if (!['assignments', 'practicals'].includes(resource) || !['lecturer', 'university_admin'].includes(req.user!.role) || !mongoose.isValidObjectId(req.params.id)) throw new AccessDenied();
  const taskModel: any = resource === 'assignments' ? Assignment : PracticalExercise;
  const scoped = Object.create(req) as AuthenticatedRequest; scoped.params = { resource };
  const task = await taskModel.findOne({ $and: [await roleFilter(scoped), { _id: req.params.id }] }).lean(); if (!task) throw new AccessDenied();
  const child = resource === 'assignments' ? 'assignment-submissions' : 'practical-submissions';
  const field = resource === 'assignments' ? 'assignmentId' : 'practicalExerciseId';
  const page = Number(req.query.page || 1), limit = Number(req.query.limit || 20);
  if (Object.keys(req.query).some(key => !['page', 'limit'].includes(key)) || !Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new RequestError(400, 'Use a positive page and limit no greater than 100.');
  const scope = { universityId: req.user!.universityId, [field]: task._id };
  const [rows, total] = await Promise.all([assessmentModels[child].find(scope).populate(scopedPopulation(req, ['studentId'])).sort({ submittedAt: 1, _id: 1 }).skip((page - 1) * limit).limit(limit).lean(), assessmentModels[child].countDocuments(scope)]);
  const users = await Student.find({ universityId: req.user!.universityId, _id: { $in: rows.map((row: any) => row.studentId?._id).filter(Boolean) } }).populate({ path: 'userId', select: 'firstName lastName', match: { universityId: req.user!.universityId } }).select('userId').lean();
  const names = new Map(users.map((row: any) => [String(row._id), [row.userId?.firstName, row.userId?.lastName].filter(Boolean).join(' ')]));
  return { task, data: rows.map((row: any) => ({ ...visibleCoursework(req, row, child), studentName: names.get(String(row.studentId?._id)) || 'Name unavailable' })), pagination: { page, limit, total, pages: Math.ceil(total / limit) }, resource: child };
}
