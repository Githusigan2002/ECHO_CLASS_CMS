import mongoose, { type ClientSession } from 'mongoose';
import { randomBytes } from 'node:crypto';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { AccessDenied, RequestError } from '../middleware/accessControl.js';
import { FeedbackPeriod, AnonymousFeedbackResponse, FeedbackEligibility } from '../models/AnonymousFeedback.js';
import Student from '../models/Student.js';
import Lecturer from '../models/Lecturer.js';
import User from '../models/User.js';
import Subject from '../models/Subject.js';
import AcademicClass from '../models/AcademicClass.js';
import Batch from '../models/Batch.js';
import { academicNow, teachingRows } from './teachingPolicy.js';
import { lockAcademicScope } from './academicIntegrity.js';
import { recordAudit } from './audit.js';
import { stableCommunicationId } from './communications.js';
import { validId } from './fileAuthorization.js';
import { onlyFields, boundedText, boundedPage } from './sensitiveValidation.js';
import { instant } from './academicTime.js';

async function transaction<T>(req: AuthenticatedRequest, run: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession(); let result!: T;
  try { await session.withTransaction(async () => { await lockAcademicScope(req.user!.universityId, session, true); result = await run(session); }); return result; }
  finally { await session.endSession(); }
}
async function periodFor(req: AuthenticatedRequest, session?: ClientSession) {
  const period = await FeedbackPeriod.findOne({ _id: validId(req.params.id), universityId: req.user!.universityId }, null, { session }).lean();
  if (!period) throw new AccessDenied();
  return period;
}
const periodView = (row: any) => ({ _id: row._id, subjectId: row.subjectId, lecturerId: row.lecturerId, label: row.label, academicYear: row.academicYear, semester: row.semester, opensAt: row.opensAt, closesAt: row.closesAt, state: row.state, version: row.version });
async function classInPeriod(classId: unknown, period: any, session?: ClientSession) {
  const academicClass = await AcademicClass.findOne({ _id: classId, universityId: period.universityId, semester: period.semester }, null, { session }).select('batchId').lean();
  const batch = academicClass && await Batch.findOne({ _id: academicClass.batchId, universityId: period.universityId, academicYear: period.academicYear }, null, { session }).select('courseId').lean();
  return Boolean(batch && await Subject.exists({ _id: period.subjectId, universityId: period.universityId, courseId: batch.courseId }).session(session ?? null));
}
async function periodAudit(req: AuthenticatedRequest, periodId: unknown, action: string, session: ClientSession) {
  // Never link the submitting student to a response in audit, log or receipt.
  await recordAudit(req, { scope: 'tenant', universityId: req.user!.universityId, action, resourceType: 'feedback_period', resourceId: periodId }, session);
}

export async function createFeedbackPeriod(req: AuthenticatedRequest) {
  onlyFields(req.body, ['subjectId', 'lecturerId', 'label', 'academicYear', 'semester', 'opensAt', 'closesAt']);
  const subjectId = validId(req.body.subjectId), lecturerId = validId(req.body.lecturerId), label = boundedText(req.body.label, 120, true);
  const academicYear = boundedText(req.body.academicYear, 40, true), semester = req.body.semester;
  if (!Number.isInteger(semester) || semester < 1 || semester > 20) throw new RequestError(400, 'Choose an academic semester from 1 to 20.');
  const opensAt = instant(req.body.opensAt, 'opensAt'), closesAt = instant(req.body.closesAt, 'closesAt');
  if (!Number.isFinite(opensAt.getTime()) || !Number.isFinite(closesAt.getTime()) || closesAt <= opensAt || closesAt <= academicNow(req) || closesAt.getTime() - opensAt.getTime() > 366 * 86400000) throw new RequestError(400, 'Choose a fixed period ending in the future, at most one year long.');
  return transaction(req, async session => {
    const universityId = req.user!.universityId!;
    if (!await Subject.exists({ _id: subjectId, universityId }).session(session) || !await Lecturer.exists({ _id: lecturerId, universityId, status: 'active' }).session(session)) throw new AccessDenied();
    const allocations = await teachingRows(req, { subjectId, lecturerId }, session);
    const context = { universityId, subjectId, academicYear, semester };
    let eligible = false;
    for (const row of allocations) if (await classInPeriod(row.classId, context, session)) { eligible = true; break; }
    if (!eligible) throw new AccessDenied('Choose an active allocation in the stated academic year and semester.');
    if (await FeedbackPeriod.exists({ universityId, subjectId, lecturerId, academicYear, semester }).session(session)) throw new RequestError(409, 'This subject and lecturer already have a fixed feedback period for that academic term.');
    if (await FeedbackPeriod.exists({ universityId, subjectId, lecturerId, opensAt: { $lt: closesAt }, closesAt: { $gt: opensAt } }).session(session)) throw new RequestError(409, 'Feedback periods for this subject and lecturer cannot overlap.');
    const period = (await FeedbackPeriod.create([{ universityId, subjectId, lecturerId, label, academicYear, semester, opensAt, closesAt }], { session }))[0]!;
    await periodAudit(req, period._id, 'feedback_period.created', session);
    return periodView(period);
  });
}

export async function listFeedbackPeriods(req: AuthenticatedRequest) {
  const { page, limit } = boundedPage(req), universityId = req.user!.universityId, filter: Record<string, any> = { universityId };
  if (req.user!.role === 'lecturer') {
    const lecturer = await Lecturer.findOne({ universityId, userId: req.user!.id, status: 'active' }).select('_id').lean();
    if (!lecturer) throw new AccessDenied();
    filter.lecturerId = lecturer._id;
  } else if (req.user!.role === 'student') {
    const student = await Student.findOne({ universityId, userId: req.user!.id, status: 'active' }).select('classId').lean();
    const rows = student?.classId ? await teachingRows(req, { classId: student.classId }) : [];
    const academicClass = student?.classId && await AcademicClass.findOne({ _id: student.classId, universityId }).select('batchId semester').lean();
    const batch = academicClass && await Batch.findOne({ _id: academicClass.batchId, universityId }).select('academicYear').lean();
    filter.academicYear = batch ? batch.academicYear : ''; filter.semester = academicClass ? academicClass.semester : -1;
    filter.$or = rows.length ? rows.map(row => ({ subjectId: row.subjectId, lecturerId: row.lecturerId })) : [{ _id: { $in: [] } }];
    filter.opensAt = { $lte: academicNow(req) }; filter.closesAt = { $gt: academicNow(req) }; filter.state = 'open';
  }
  const [rows, total] = await Promise.all([FeedbackPeriod.find(filter).sort({ opensAt: -1, _id: 1 }).skip((page - 1) * limit).limit(limit).lean(), FeedbackPeriod.countDocuments(filter)]);
  const used = req.user!.role === 'student' ? await FeedbackEligibility.find({ universityId, userId: req.user!.id, periodId: { $in: rows.map(row => row._id) } }).select('periodId').lean() : [];
  const subjects = await Subject.find({ universityId, _id: { $in: rows.map(row => row.subjectId) } }).select('name').lean();
  const lecturers = await Lecturer.find({ universityId, _id: { $in: rows.map(row => row.lecturerId) } }).select('userId').lean();
  const users = await User.find({ universityId, _id: { $in: lecturers.map(lecturer => lecturer.userId) }, role: 'lecturer' }).select('firstName lastName name').lean();
  return { data: rows.map(row => {
    const lecturer = lecturers.find(entry => String(entry._id) === String(row.lecturerId));
    const user = users.find(entry => String(entry._id) === String(lecturer?.userId));
    return { ...periodView(row), subjectName: subjects.find(subject => String(subject._id) === String(row.subjectId))?.name || 'Subject', lecturerName: user ? (user.name || `${user.firstName} ${user.lastName}`).trim() : 'Lecturer', ...(req.user!.role === 'student' ? { submitted: used.some(entry => String(entry.periodId) === String(row._id)) } : {}) };
  }), pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function submitAnonymousFeedback(req: AuthenticatedRequest) {
  onlyFields(req.body, ['rating', 'teachingQuality', 'communication', 'comments']);
  const scores: Record<string, number> = {};
  for (const key of ['rating', 'teachingQuality', 'communication']) {
    const value = req.body[key]; if (!Number.isInteger(value) || value < 1 || value > 5) throw new RequestError(400, 'Each rating must be an integer from 1 to 5.'); scores[key] = value;
  }
  const comments = boundedText(req.body.comments, 2000);
  await transaction(req, async session => {
    const period = await periodFor(req, session), universityId = req.user!.universityId!, now = academicNow(req);
    if (period.state !== 'open' || period.opensAt > now || period.closesAt <= now) throw new RequestError(409, 'This feedback period is closed.');
    const student = await Student.findOne({ universityId, userId: req.user!.id, status: 'active' }, null, { session }).select('classId').lean();
    if (!student?.classId || !await classInPeriod(student.classId, period, session) || !await Lecturer.exists({ _id: period.lecturerId, universityId, status: 'active' }).session(session) || !(await teachingRows(req, { classId: student.classId, subjectId: period.subjectId, lecturerId: period.lecturerId }, session)).length) throw new AccessDenied('This feedback period is not available to your enrollment.');
    const _id = stableCommunicationId(`feedback-participation:${universityId}:${period._id}:${req.user!.id}`);
    if (await FeedbackEligibility.exists({ _id }).session(session)) throw new RequestError(409, 'You already submitted feedback for this period.');
    await FeedbackEligibility.create([{ _id, universityId, periodId: period._id, userId: req.user!.id }], { session });
    // Random IDs do not encode submission time. No response ID is returned to the author.
    await AnonymousFeedbackResponse.create([{ _id: new mongoose.Types.ObjectId(randomBytes(12)), universityId, periodId: period._id, ...scores, comments }], { session });
  });
  return { accepted: true };
}

export async function feedbackModeration(req: AuthenticatedRequest) {
  const { page, limit } = boundedPage(req), period = await periodFor(req);
  const filter = { universityId: req.user!.universityId, periodId: period._id };
  const [rows, total] = await Promise.all([AnonymousFeedbackResponse.find(filter).select('_id rating teachingQuality communication comments moderation').sort({ _id: 1 }).skip((page - 1) * limit).limit(limit).lean(), AnonymousFeedbackResponse.countDocuments(filter)]);
  await transaction(req, session => periodAudit(req, period._id, 'feedback_period.saved', session));
  return { data: rows, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}
export async function moderateFeedback(req: AuthenticatedRequest) {
  onlyFields(req.body, ['moderation']);
  if (!['approved', 'rejected'].includes(req.body.moderation)) throw new RequestError(400, 'Approve or reject the response.');
  return transaction(req, async session => {
    const period = await periodFor(req, session); if (period.state === 'finalized') throw new RequestError(409, 'A finalized period cannot be changed.');
    const result = await AnonymousFeedbackResponse.updateOne({ _id: validId(req.params.responseId), universityId: req.user!.universityId, periodId: period._id, moderation: 'pending' }, { $set: { moderation: req.body.moderation } }, { session });
    if (result.modifiedCount !== 1) throw new RequestError(409, 'This response is unavailable or already moderated.');
    await periodAudit(req, period._id, 'feedback_period.updated', session);
    return { moderated: true };
  });
}
export async function finalizeFeedback(req: AuthenticatedRequest) {
  onlyFields(req.body, ['expectedVersion']);
  return transaction(req, async session => {
    const period = await periodFor(req, session);
    if (period.state === 'finalized' || req.body.expectedVersion !== period.version) throw new RequestError(409, 'The period changed. Refresh before finalizing.');
    if (period.closesAt > academicNow(req)) throw new RequestError(409, 'Wait until the fixed feedback period closes.');
    const filter = { universityId: req.user!.universityId, periodId: period._id };
    if (await AnonymousFeedbackResponse.exists({ ...filter, moderation: 'pending' }).session(session)) throw new RequestError(409, 'Moderate all responses before finalizing.');
    const grouped = await AnonymousFeedbackResponse.aggregate([{ $match: { ...filter, moderation: 'approved' } }, { $group: { _id: null, count: { $sum: 1 }, rating: { $avg: '$rating' }, teachingQuality: { $avg: '$teachingQuality' }, communication: { $avg: '$communication' } } }]).session(session);
    const aggregate = grouped[0], summary = aggregate?.count >= 5 ? Object.fromEntries(['rating', 'teachingQuality', 'communication'].map(key => [key, Math.round(aggregate[key] * 10) / 10])) : null;
    await FeedbackPeriod.updateOne({ _id: period._id, state: 'open', version: period.version }, { $set: { state: 'finalized', summary }, $inc: { version: 1 } }, { session });
    await periodAudit(req, period._id, 'feedback_period.updated', session);
    return { finalized: true };
  });
}
export async function feedbackAggregate(req: AuthenticatedRequest) {
  onlyFields(req.query, []); const period = await periodFor(req);
  if (req.user!.role === 'lecturer' && !await Lecturer.exists({ _id: period.lecturerId, universityId: req.user!.universityId, userId: req.user!.id, status: 'active' })) throw new AccessDenied();
  return { available: period.state === 'finalized' && Boolean(period.summary), ratings: period.state === 'finalized' ? period.summary : null };
}
