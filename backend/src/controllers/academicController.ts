import type { Response } from 'express';
import mongoose, { type ClientSession } from 'mongoose';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { AccessDenied, RequestError } from '../middleware/accessControl.js';
import University from '../models/University.js';
import Lecturer from '../models/Lecturer.js';
import Student from '../models/Student.js';
import Attendance from '../models/Attendance.js';
import Timetable from '../models/Timetable.js';
import TeachingAllocation from '../models/TeachingAllocation.js';
import TeachingSession from '../models/TeachingSession.js';
import SessionAttendance from '../models/SessionAttendance.js';
import AttendanceRevision from '../models/AttendanceRevision.js';
import { lockAcademicScope } from '../services/academicIntegrity.js';
import { recordAudit } from '../services/audit.js';
import { queueCommunication } from '../services/communications.js';
import { academicNow, teachingPolicy } from '../services/teachingPolicy.js';
import { instant, validTimeZone, weeklyOccurrences, wallInstant, weekdays } from '../services/academicTime.js';
import { assertNoScheduleConflict, requireAllocation, validateTeachingPair } from '../services/academicScheduling.js';
import { classRoster } from '../services/academicRoster.js';
import { previewTeachingSetup, activateReviewedTeaching } from '../services/teachingSetup.js';
import { pagination, parseListQuery, stableSort } from '../services/listQuery.js';

function body(req: AuthenticatedRequest, allowed: string[]) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body) || Object.keys(req.body).some(key => !allowed.includes(key))) throw new RequestError(400, 'Unsupported request fields.');
  return req.body;
}
function id(value: unknown, field = 'id'): string {
  if (typeof value !== 'string' || !mongoose.isValidObjectId(value)) throw new RequestError(400, `Invalid ${field}.`, { [field]: 'Choose a valid record.' });
  return new mongoose.Types.ObjectId(value).toHexString();
}
function reason(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 500) throw new RequestError(400, 'A reason of 1 to 500 characters is required.', { reason: 'Explain this change.' });
  return value.trim();
}
function expected(value: unknown, actual: number) {
  if (!Number.isSafeInteger(value) || value !== actual) throw new RequestError(409, 'This record changed. Refresh it before saving again.');
}
function admin(req: AuthenticatedRequest) { if (req.user!.role !== 'university_admin') throw new AccessDenied(); }
async function enabled(req: AuthenticatedRequest, session?: ClientSession) {
  const policy = await teachingPolicy(req.user!.universityId, session);
  if (policy?.teachingPolicyVersion !== 4) throw new RequestError(409, 'Your university administrator must confirm teaching arrangements before using session attendance.');
  return policy;
}
async function mutate<T>(req: AuthenticatedRequest, fn: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result: T;
    await session.withTransaction(async () => { await lockAcademicScope(req.user!.universityId, session, true); result = await fn(session); });
    return result!;
  } finally { await session.endSession(); }
}
async function audit(req: AuthenticatedRequest, session: ClientSession, action: string, type: string, resourceId: unknown) {
  await recordAudit(req, { scope: 'tenant', universityId: req.user!.universityId, action, resourceType: type, resourceId }, session);
}
const populate = (universityId: any) => ['classId', 'subjectId', 'lecturerId'].map(path => ({ path, select: path === 'lecturerId' ? 'lecturerId title designation' : 'name code', match: { universityId } }));

export async function getTeachingPolicy(req: AuthenticatedRequest, res: Response) {
  const policy = await teachingPolicy(req.user!.universityId);
  res.json({ success: true, data: { enabled: policy?.teachingPolicyVersion === 4, timeZone: policy?.academicTimeZone ?? null, attendanceWindowHours: policy?.attendanceWindowHours ?? 24, enabledAt: policy?.teachingEnabledAt ?? null, now: academicNow(req), rosterLimit: 500 } });
}
export async function previewSetup(req: AuthenticatedRequest, res: Response) {
  admin(req); const values = body(req, ['timeZone', 'attendanceWindowHours']);
  const result = await previewTeachingSetup(req.user!.universityId, values.timeZone, values.attendanceWindowHours);
  const { pairs, ...safe } = result;
  res.json({ success: true, data: safe });
}
export async function activateTeaching(req: AuthenticatedRequest, res: Response) {
  admin(req); const values = body(req, ['timeZone', 'attendanceWindowHours', 'fingerprint']);
  const result = await activateReviewedTeaching(req.user!.universityId, { timeZone: values.timeZone, attendanceWindowHours: values.attendanceWindowHours, fingerprint: values.fingerprint }, { kind: 'user', userId: req.user!.id }, academicNow(req));
  res.json({ success: true, data: result });
}
export async function updateTeachingPolicy(req: AuthenticatedRequest, res: Response) {
  admin(req); const values = body(req, ['attendanceWindowHours']);
  if (!Number.isInteger(values.attendanceWindowHours) || values.attendanceWindowHours < 1 || values.attendanceWindowHours > 168) throw new RequestError(400, 'Choose a marking window of 1 to 168 hours.');
  await mutate(req, async session => { await enabled(req, session); await University.updateOne({ _id: req.user!.universityId }, { $set: { attendanceWindowHours: values.attendanceWindowHours } }, { session }); await audit(req, session, 'teaching_policy.updated', 'teaching_policy', req.user!.universityId); });
  res.json({ success: true });
}

export async function listAllocations(req: AuthenticatedRequest, res: Response) {
  await enabled(req);
  const query = parseListQuery(req.query, ['classId', 'subjectId', 'lecturerId', 'status'], ['selectedId']);
  if (query.search) throw new RequestError(400, 'Filter allocations by class, subject or lecturer.');
  const teacher = req.user!.role === 'lecturer' ? await Lecturer.findOne({ universityId: req.user!.universityId, userId: req.user!.id }).select('_id').lean() : null;
  if (req.user!.role === 'lecturer' && !teacher) throw new AccessDenied();
  const filter = { $and: [{ universityId: req.user!.universityId, ...(teacher ? { lecturerId: teacher._id } : {}) }, query.filters] };
  const [data, total] = await Promise.all([TeachingAllocation.find(filter).populate(populate(req.user!.universityId)).sort(stableSort(query)).skip((query.page - 1) * query.limit).limit(query.limit).lean(), TeachingAllocation.countDocuments(filter)]);
  const selected = req.query.selectedId ? await TeachingAllocation.findOne({ $and: [filter, { _id: id(req.query.selectedId, 'selectedId') }] }).populate(populate(req.user!.universityId)).lean() : null;
  res.json({ success: true, data, selected, pagination: pagination(query, total) });
}
export async function createAllocation(req: AuthenticatedRequest, res: Response) {
  admin(req); const values = body(req, ['classId', 'subjectId', 'lecturerId', 'validFrom', 'validUntil']);
  for (const field of ['classId', 'subjectId', 'lecturerId']) id(values[field], field);
  const from = instant(values.validFrom, 'validFrom'), until = values.validUntil ? instant(values.validUntil, 'validUntil') : null;
  if (until && until <= from) throw new RequestError(400, 'Allocation end must be after its start.');
  const result = await mutate(req, async session => {
    await enabled(req, session); await validateTeachingPair(req.user!.universityId, values, session);
    const duplicate = await TeachingAllocation.findOne({ universityId: req.user!.universityId, classId: values.classId, subjectId: values.subjectId, lecturerId: values.lecturerId, status: 'active', validFrom: { $lt: until ?? new Date('9999-01-01') }, $or: [{ validUntil: null }, { validUntil: { $gt: from } }] }, null, { session }).lean();
    if (duplicate) throw new RequestError(409, 'This lecturer already has an overlapping allocation for the class and subject.');
    const row = (await TeachingAllocation.create([{ ...values, validFrom: from, validUntil: until, universityId: req.user!.universityId, source: 'administrator', createdByUserId: req.user!.id }], { session }))[0];
    await audit(req, session, 'teaching_allocation.created', 'teaching_allocation', row._id); return row;
  });
  res.status(201).json({ success: true, data: result });
}
export async function revokeAllocation(req: AuthenticatedRequest, res: Response) {
  admin(req); const values = body(req, ['reason']); const why = reason(values.reason); id(req.params.id);
  await mutate(req, async session => {
    await enabled(req, session);
    const row = await TeachingAllocation.findOne({ _id: req.params.id, universityId: req.user!.universityId }, null, { session });
    if (!row) throw new AccessDenied();
    if (row.status === 'revoked') return;
    row.status = 'revoked'; row.revokedAt = academicNow(req); row.revokeReason = why; await row.save({ session });
    await Timetable.updateMany({ universityId: req.user!.universityId, allocationId: row._id }, { $set: { isActive: false }, $inc: { version: 1 } }, { session });
    await TeachingSession.updateMany({ universityId: req.user!.universityId, allocationId: row._id, status: 'scheduled', startsAt: { $gt: academicNow(req) } }, { $set: { status: 'cancelled', stateReason: why }, $inc: { version: 1 } }, { session });
    await audit(req, session, 'teaching_allocation.revoked', 'teaching_allocation', row._id);
  });
  res.json({ success: true });
}

export async function saveTimetable(req: AuthenticatedRequest, res: Response) {
  admin(req); const values = body(req, ['allocationId', 'classId', 'subjectId', 'lecturerId', 'day', 'startTime', 'endTime', 'room', 'validFrom', 'validUntil', 'timeZone', 'expectedVersion']);
  if (req.params.id) id(req.params.id);
  const result = await mutate(req, async session => {
    const policy = await teachingPolicy(req.user!.universityId, session);
    const existing = req.params.id ? await Timetable.findOne({ _id: req.params.id, universityId: req.user!.universityId }, null, { session }) : null;
    if (req.params.id && !existing) throw new AccessDenied();
    if (existing) expected(values.expectedVersion, existing.version ?? 0);
    if (policy?.academicTimeZone && values.timeZone && values.timeZone !== policy.academicTimeZone) throw new RequestError(400, 'Use the institution timezone for weekly bookings.', { timeZone: 'The institution timezone cannot be overridden by a booking.' });
    const zone = validTimeZone(policy?.academicTimeZone || values.timeZone);
    const data: any = { ...(existing?.toObject() || {}), ...values, timeZone: zone, universityId: req.user!.universityId, isActive: true };
    delete data.expectedVersion;
    if (policy?.teachingPolicyVersion === 4) {
      const occurrences = weeklyOccurrences(data);
      const allocation = await requireAllocation(req.user!.universityId, id(values.allocationId, 'allocationId'), occurrences[0].startsAt, occurrences.at(-1)!.endsAt, session);
      for (const key of ['classId', 'subjectId', 'lecturerId']) { if (values[key] && String(values[key]) !== String((allocation as any)[key])) throw new AccessDenied('Timetable identity must match its allocation.'); data[key] = (allocation as any)[key]; }
      data.allocationId = allocation._id;
      if (existing && await TeachingSession.findOne({ universityId: req.user!.universityId, timetableId: existing._id }, null, { session }).select('_id')) throw new RequestError(409, 'This weekly row has materialized sessions. Retire it and add a replacement to retain history.');
      await assertNoScheduleConflict(req.user!.universityId, data, occurrences, session, { timetableId: existing?._id });
    } else {
      if (values.allocationId || values.validFrom || values.validUntil) throw new RequestError(409, 'Confirm teaching arrangements before creating dated weekly bookings.');
      await validateTeachingPair(req.user!.universityId, data, session);
      // Legacy repair is limited to weekly values. No historical period is inferred.
      if (!weekdays.includes(data.day) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(data.startTime || '') || !/^([01]\d|2[0-3]):[0-5]\d$/.test(data.endTime || '') || data.endTime <= data.startTime) throw new RequestError(400, 'Choose a valid weekday and increasing HH:mm times.');
      const others = await Timetable.find({ universityId: req.user!.universityId, isActive: { $ne: false }, day: data.day, ...(existing ? { _id: { $ne: existing._id } } : {}) }, null, { session }).lean();
      if (others.some(row => (String(row.classId) === String(data.classId) || String(row.lecturerId) === String(data.lecturerId) || Boolean(row.room?.trim() && row.room.trim().toLowerCase() === String(data.room || '').trim().toLowerCase())) && row.startTime! < data.endTime && data.startTime < row.endTime!)) throw new RequestError(409, 'This class, lecturer or room overlaps another weekly timetable.');
    }
    data.version = (existing?.version ?? -1) + 1;
    const row = existing ? await Timetable.findOneAndUpdate({ _id: existing._id, universityId: req.user!.universityId }, data, { returnDocument: 'after', runValidators: true, session }) : (await Timetable.create([data], { session }))[0];
    await audit(req, session, `timetables.${existing ? 'updated' : 'created'}`, 'timetables', row!._id); return row;
  });
  res.status(req.params.id ? 200 : 201).json({ success: true, data: result });
}
export async function retireTimetable(req: AuthenticatedRequest, res: Response) {
  admin(req); id(req.params.id); const values = body(req, ['reason', 'expectedVersion']); const why = reason(values.reason);
  await mutate(req, async session => {
    const row = await Timetable.findOne({ _id: req.params.id, universityId: req.user!.universityId }, null, { session });
    if (!row) throw new AccessDenied(); expected(values.expectedVersion, row.version ?? 0);
    row.isActive = false; row.retiredAt = academicNow(req); row.retireReason = why; row.version = (row.version ?? 0) + 1; await row.save({ session });
    // Explicit dated sessions remain their own bookings and history.
    await audit(req, session, 'timetables.updated', 'timetables', row._id);
  });
  res.json({ success: true, message: `Weekly timetable retired: ${why}` });
}

async function sessionFilter(req: AuthenticatedRequest): Promise<any> {
  const tenant = { universityId: req.user!.universityId };
  if (req.user!.role === 'university_admin') return tenant;
  if (req.user!.role === 'lecturer') {
    const teacher = await Lecturer.findOne({ ...tenant, userId: req.user!.id }).select('_id').lean();
    if (!teacher) throw new AccessDenied(); return { ...tenant, lecturerId: teacher._id };
  }
  const student = await Student.findOne({ ...tenant, userId: req.user!.id }).select('_id').lean();
  if (!student) throw new AccessDenied(); return { ...tenant, 'roster.studentId': student._id };
}
export async function listSessions(req: AuthenticatedRequest, res: Response) {
  await enabled(req);
  const query = parseListQuery(req.query, ['classId', 'subjectId', 'lecturerId', 'status', 'startsAt']);
  if (query.search) throw new RequestError(400, 'Filter sessions by class, subject or status.');
  const filter = { $and: [await sessionFilter(req), query.filters] };
  const [data, total] = await Promise.all([TeachingSession.find(filter).select('-roster').populate(populate(req.user!.universityId)).sort(stableSort(query)).skip((query.page - 1) * query.limit).limit(query.limit).lean(), TeachingSession.countDocuments(filter)]);
  res.json({ success: true, data, pagination: pagination(query, total) });
}
export async function createSession(req: AuthenticatedRequest, res: Response) {
  const values = body(req, ['allocationId', 'timetableId', 'date', 'startTime', 'endTime', 'startsAt', 'endsAt', 'room']);
  const result = await mutate(req, async session => {
    const policy = await enabled(req, session);
    let start: Date, end: Date, timetable: any = null;
    if (values.timetableId) {
      timetable = await Timetable.findOne({ _id: id(values.timetableId, 'timetableId'), universityId: req.user!.universityId, isActive: { $ne: false } }, null, { session }).lean();
      if (!timetable?.allocationId || !timetable.validFrom || !timetable.validUntil) throw new RequestError(409, 'Give this weekly row a reviewed allocation and date range before materializing sessions.');
      if (typeof values.date !== 'string' || values.date < timetable.validFrom || values.date > timetable.validUntil || weekdays[new Date(`${values.date}T00:00:00Z`).getUTCDay()] !== timetable.day) throw new RequestError(400, 'Choose a date within this weekly row and its weekday.');
      start = wallInstant(values.date, timetable.startTime, policy.academicTimeZone!); end = wallInstant(values.date, timetable.endTime, policy.academicTimeZone!);
    } else if (values.startsAt || values.endsAt) { start = instant(values.startsAt, 'startsAt'); end = instant(values.endsAt, 'endsAt'); }
    else { start = wallInstant(values.date, values.startTime, policy.academicTimeZone!); end = wallInstant(values.date, values.endTime, policy.academicTimeZone!); }
    if (start < academicNow(req) || end <= start || end.getTime() - start.getTime() > 86400000) throw new RequestError(400, 'Schedule a future session with an end after its start and duration no longer than 24 hours.');
    const allocation = await requireAllocation(req.user!.universityId, id(String(timetable?.allocationId || values.allocationId || ''), 'allocationId'), start, end, session);
    if (req.user!.role === 'lecturer' && !(await Lecturer.findOne({ _id: allocation.lecturerId, userId: req.user!.id, universityId: req.user!.universityId }, null, { session }).select('_id'))) throw new AccessDenied();
    const data: any = { universityId: req.user!.universityId, allocationId: allocation._id, classId: allocation.classId, subjectId: allocation.subjectId, lecturerId: allocation.lecturerId, startsAt: start, endsAt: end, timeZone: policy.academicTimeZone, room: timetable?.room || (typeof values.room === 'string' ? values.room.trim() : ''), timetableId: timetable?._id || null };
    await assertNoScheduleConflict(req.user!.universityId, data, [data], session, { sourceTimetableId: timetable?._id });
    const row = (await TeachingSession.create([{ ...data, roster: await classRoster(req.user!.universityId, data.classId, session), rosterObservedAt: academicNow(req), createdByUserId: req.user!.id }], { session }))[0];
    await audit(req, session, 'teaching_session.created', 'teaching_session', row._id); return row;
  });
  res.status(201).json({ success: true, data: result });
}
export async function updateSessionState(req: AuthenticatedRequest, res: Response) {
  id(req.params.id); const values = body(req, ['status', 'reason', 'expectedVersion']); const why = reason(values.reason);
  if (!['held', 'cancelled'].includes(values.status)) throw new RequestError(400, 'Choose held or cancelled.');
  await mutate(req, async session => {
    const row = await TeachingSession.findOne({ $and: [await sessionFilter(req), { _id: req.params.id }] }, null, { session });
    if (!row) throw new AccessDenied();
    const policy = await enabled(req, session);
    expected(values.expectedVersion, row.version);
    if (row.status === 'cancelled') throw new RequestError(409, 'Cancelled sessions are retained and cannot be reopened. Schedule a replacement.');
    if (values.status === 'held') {
      if (row.status !== 'scheduled' || row.endsAt > academicNow(req)) throw new RequestError(409, 'Only an ended scheduled session can be confirmed held.');
      if (req.user!.role !== 'university_admin') await requireAllocation(req.user!.universityId, row.allocationId, row.startsAt, row.endsAt, session);
    } else if (row.status === 'held' && req.user!.role !== 'university_admin') throw new AccessDenied('Only a university administrator can cancel a previously held session.');
    row.status = values.status; row.stateReason = why;
    if (values.status === 'held') row.markingDeadline = new Date(row.endsAt.getTime() + (policy.attendanceWindowHours ?? 24) * 3600000);
    row.version++; await row.save({ session });
    await audit(req, session, `teaching_session.${values.status}`, 'teaching_session', row._id);
  });
  res.json({ success: true });
}

export async function getRoster(req: AuthenticatedRequest, res: Response) {
  id(req.params.id);
  const row = await TeachingSession.findOne({ $and: [await sessionFilter(req), { _id: req.params.id }] }).lean();
  if (!row) throw new AccessDenied();
  const policy = await enabled(req);
  const own = req.user!.role === 'student' ? await Student.findOne({ universityId: req.user!.universityId, userId: req.user!.id }).select('_id').lean() : null;
  const members = own ? row.roster.filter(member => String(member.studentId) === String(own._id)) : row.roster;
  const entries = await SessionAttendance.find({ universityId: req.user!.universityId, sessionId: row._id, studentId: { $in: members.map(member => member.studentId) } }).select('studentId status remarks updatedAt').lean();
  const now = academicNow(req);
  const allocationActive = req.user!.role === 'lecturer' && await Lecturer.exists({ _id: row.lecturerId, universityId: req.user!.universityId, userId: req.user!.id, status: 'active' }) ? Boolean(await TeachingAllocation.exists({ _id: row.allocationId, universityId: req.user!.universityId, status: 'active', validFrom: { $lte: row.startsAt }, $or: [{ validUntil: null }, { validUntil: { $gte: row.endsAt } }] })) : false;
  const canWrite = row.status === 'held' && row.endsAt <= now && (req.user!.role === 'university_admin' || (allocationActive && now.getTime() <= (row.markingDeadline?.getTime() ?? row.endsAt.getTime() + (policy.attendanceWindowHours ?? 24) * 3600000)));
  if (req.user!.role === 'lecturer' && row.status !== 'held' && row.startsAt > now && !allocationActive) throw new AccessDenied('Future rosters require a current, compatible teaching allocation.');
  res.json({ success: true, data: { canWrite, session: { ...row, roster: undefined }, members: members.map(member => ({ ...member, attendance: entries.find(entry => String(entry.studentId) === String(member.studentId)) || null })) } });
}
export async function saveRoster(req: AuthenticatedRequest, res: Response) {
  id(req.params.id); const values = body(req, ['entries', 'expectedVersion', 'reason']);
  const result = await mutate(req, async session => {
    const row = await TeachingSession.findOne({ $and: [await sessionFilter(req), { _id: req.params.id }] }, null, { session });
    if (!row) throw new AccessDenied();
    const policy = await enabled(req, session);
    expected(values.expectedVersion, row.version);
    const now = academicNow(req);
    if (row.status !== 'held' || row.endsAt > now) throw new RequestError(409, 'Attendance can be saved only for an ended session confirmed held.');
    const administrator = req.user!.role === 'university_admin';
    if (!administrator) {
      await requireAllocation(req.user!.universityId, row.allocationId, row.startsAt, row.endsAt, session);
      if (now.getTime() > (row.markingDeadline?.getTime() ?? row.endsAt.getTime() + (policy.attendanceWindowHours ?? 24) * 3600000)) throw new RequestError(409, 'The marking window has closed. Ask a university administrator for an audited correction.');
    }
    const why = administrator || row.attendanceSavedAt ? reason(values.reason) : 'Initial lecturer roster submission.';
    if (!Array.isArray(values.entries) || values.entries.length !== row.roster.length || values.entries.length > 500) throw new RequestError(400, 'Submit one explicit attendance status for every roster member.');
    const seen = new Set<string>();
    const checked: Array<{ studentId: string; status: string; remarks: string }> = [];
    for (const entry of values.entries) {
      if (!entry || typeof entry !== 'object' || Object.keys(entry).some(key => !['studentId', 'status', 'remarks'].includes(key))) throw new RequestError(400, 'Unsupported roster fields.');
      const studentId = id(entry.studentId, 'studentId');
      if (seen.has(studentId) || !row.roster.some(member => String(member.studentId) === studentId)) throw new RequestError(400, 'Duplicate or out-of-roster students are not allowed.');
      seen.add(studentId);
      if (!['present', 'absent', 'late', 'excused'].includes(entry.status) || (entry.remarks !== undefined && (typeof entry.remarks !== 'string' || entry.remarks.length > 500))) throw new RequestError(400, 'Choose an attendance status and remarks of up to 500 characters.');
      checked.push({ studentId, status: entry.status, remarks: (entry.remarks || '').trim() });
    }
    const previous = await SessionAttendance.find({ universityId: req.user!.universityId, sessionId: row._id }, null, { session }).lean();
    const writes: any[] = [], revisions: any[] = [];
    for (const entry of checked) {
      const old = previous.find(item => String(item.studentId) === entry.studentId);
      const remarks = (entry.remarks || '').trim();
      if (old?.status === entry.status && old?.remarks === remarks) continue;
      writes.push({ updateOne: { filter: { universityId: req.user!.universityId, sessionId: row._id, studentId: entry.studentId }, update: { $set: { status: entry.status, remarks } }, upsert: true } });
      revisions.push({ universityId: req.user!.universityId!, sessionId: row._id, studentId: entry.studentId, actorUserId: req.user!.id, previousStatus: old?.status || 'unmarked', status: entry.status, previousRemarks: old?.remarks || '', remarks, reason: why, occurredAt: now, version: row.version + 1 });
    }
    if (writes.length) await SessionAttendance.bulkWrite(writes, { session, ordered: true });
    if (revisions.length) await AttendanceRevision.insertMany(revisions, { session, ordered: true });
    row.version++; row.attendanceSavedAt = now; await row.save({ session });
    await audit(req, session, administrator ? 'session_attendance.corrected' : 'session_attendance.saved', 'session_attendance', row._id);
    const correctedIds = revisions.filter(revision => revision.previousStatus !== 'unmarked').map(revision => revision.studentId);
    if (correctedIds.length) {
      const students = await Student.find({ universityId: req.user!.universityId, _id: { $in: correctedIds }, status: 'active' }, null, { session }).select('userId').lean();
      await queueCommunication(req, 'session-attendance', row, null, session, 'attendance-corrected', students.map(student => student.userId));
    }
    return { version: row.version, saved: values.entries.length };
  });
  res.json({ success: true, data: result });
}
export async function attendanceHistory(req: AuthenticatedRequest, res: Response) {
  id(req.params.id);
  const row = await TeachingSession.findOne({ $and: [await sessionFilter(req), { _id: req.params.id }] }).select('_id').lean();
  if (!row) throw new AccessDenied();
  await enabled(req);
  const query = parseListQuery(req.query, ['studentId']);
  const own = req.user!.role === 'student' ? await Student.findOne({ universityId: req.user!.universityId, userId: req.user!.id }).select('_id').lean() : null;
  const filter = { $and: [{ universityId: req.user!.universityId, sessionId: row._id, ...(own ? { studentId: own._id } : {}) }, query.filters] };
  const [data, total] = await Promise.all([AttendanceRevision.find(filter).populate({ path: 'actorUserId', select: 'name firstName lastName role', match: { universityId: req.user!.universityId } }).sort({ occurredAt: -1, _id: -1 }).skip((query.page - 1) * query.limit).limit(query.limit).lean(), AttendanceRevision.countDocuments(filter)]);
  res.json({ success: true, data, pagination: pagination(query, total) });
}
export async function studentAttendanceSummary(req: AuthenticatedRequest, res: Response) {
  await enabled(req);
  const student = await Student.findOne({ universityId: req.user!.universityId, userId: req.user!.id }).select('_id').lean();
  if (!student) throw new AccessDenied();
  const lessons = await TeachingSession.find({ universityId: req.user!.universityId, 'roster.studentId': student._id, status: 'held' }).select('_id').lean();
  const entries = await SessionAttendance.find({ universityId: req.user!.universityId, studentId: student._id, sessionId: { $in: lessons.map(row => row._id) } }).select('status').lean();
  const excused = entries.filter(row => row.status === 'excused').length;
  const present = entries.filter(row => ['present', 'late'].includes(row.status)).length;
  const missing = lessons.length - entries.length;
  const denominator = lessons.length - excused;
  const legacy = await Attendance.countDocuments({ universityId: req.user!.universityId, studentId: student._id });
  res.json({ success: true, data: { heldSessions: lessons.length, attended: present, excused, unmarked: missing, denominator, percentage: !missing && denominator ? present / denominator * 100 : null, legacyRecords: legacy, legacyIncluded: false } });
}
