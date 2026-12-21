import { createHash } from 'node:crypto';
import type { ClientSession } from 'mongoose';
import TeachingAllocation from '../models/TeachingAllocation.js';
import TeachingSession from '../models/TeachingSession.js';
import SessionAttendance from '../models/SessionAttendance.js';
import AttendanceRevision from '../models/AttendanceRevision.js';
import Timetable from '../models/Timetable.js';
import University from '../models/University.js';
import AuditEvent from '../models/AuditEvent.js';
import { lockAcademicScope } from './academicIntegrity.js';
import { validateTeachingPair } from './academicScheduling.js';
import { normalizedRoom, validTimeZone, weekdays } from './academicTime.js';
import { RequestError } from '../middleware/accessControl.js';

export const phase4Models = { TeachingAllocation, TeachingSession, SessionAttendance, AttendanceRevision };

// Shared by the tenant-admin endpoint and the explicitly authorized operator
// cutover. Operator work records a migration actor, never an impersonated user.
export async function activateReviewedTeaching(universityId: any, values: { timeZone: unknown; attendanceWindowHours: unknown; fingerprint: unknown }, actor: { kind: 'user'; userId: string } | { kind: 'migration' }, now = new Date()) {
  if ((await University.findById(universityId).select('teachingPolicyVersion').lean())?.teachingPolicyVersion === 4) return { noOp: true };
  const preview = await previewTeachingSetup(universityId, values.timeZone, values.attendanceWindowHours);
  if (preview.issues.length || preview.fingerprint !== values.fingerprint) throw new RequestError(409, 'Review the current teaching preview and resolve its issues before confirming.');
  await provisionTeachingStorage();
  const session = await University.startSession();
  try {
    let result: { noOp: boolean; allocations?: number; effectiveFrom?: Date };
    await session.withTransaction(async () => {
      await lockAcademicScope(universityId, session, true);
      if ((await University.findById(universityId, null, { session }).select('teachingPolicyVersion').lean())?.teachingPolicyVersion === 4) { result = { noOp: true }; return; }
      const fresh = await previewTeachingSetup(universityId, values.timeZone, values.attendanceWindowHours, session);
      if (fresh.issues.length || fresh.fingerprint !== values.fingerprint) throw new RequestError(409, 'Teaching records changed. Review a fresh preview.');
      for (const pair of fresh.pairs) await TeachingAllocation.create([{ ...pair, universityId, validFrom: now, source: 'reviewed-current-timetable', createdByKind: actor.kind, createdByUserId: actor.kind === 'user' ? actor.userId : null }], { session });
      await University.updateOne({ _id: universityId }, { $set: { teachingPolicyVersion: 4, academicTimeZone: fresh.timeZone, attendanceWindowHours: fresh.attendanceWindowHours, teachingEnabledAt: now } }, { session });
      await new AuditEvent({ actorKind: actor.kind, actorUserId: actor.kind === 'user' ? actor.userId : null, scope: 'tenant', universityId, action: 'teaching_policy.enabled', resourceType: 'teaching_policy', resourceId: universityId }).save({ session });
      result = { noOp: false, allocations: fresh.pairs.length, effectiveFrom: now };
    });
    return result!;
  } finally { await session.endSession(); }
}

export async function provisionTeachingStorage() {
  // Only new, fixed-name collections/indexes. No old attendance index is dropped
  // and no automatic startup migration or broad identity/history backfill exists.
  const indexes = await Timetable.collection.indexes();
  if (!indexes.some(index => index.name === 'legacy_timetable_slot_unique' && index.unique && JSON.stringify(index.key) === JSON.stringify({ universityId: 1, classId: 1, day: 1, startTime: 1 }) && JSON.stringify(index.partialFilterExpression) === JSON.stringify({ allocationId: null })) || indexes.some(index => index.unique && !index.partialFilterExpression && index.key.classId && index.key.day && index.key.startTime)) throw new RequestError(409, 'Scheduling storage needs its reviewed Phase 4 index deployment before teaching arrangements can be enabled.');
  for (const model of Object.values(phase4Models)) { await model.createCollection(); await model.createIndexes(); }
}
export async function previewTeachingSetup(universityId: any, timeZone: unknown, windowHours: unknown, session?: ClientSession) {
  const zone = validTimeZone(timeZone);
  if (!Number.isInteger(windowHours) || Number(windowHours) < 1 || Number(windowHours) > 168) throw new RequestError(400, 'The attendance window must be 1 to 168 whole hours.', { attendanceWindowHours: 'Choose 1 to 168 hours.' });
  const rows = await Timetable.find({ universityId, isActive: { $ne: false } }, null, { session }).sort({ _id: 1 }).lean();
  const issues: Array<{ id: string; message: string }> = [];
  const pairs = new Map<string, any>();
  for (const row of rows) {
    try {
      await validateTeachingPair(universityId, row, session);
      if (row.timeZone && row.timeZone !== zone) throw new Error('The saved booking timezone differs from the institution timezone being reviewed.');
      if (row.validFrom || row.validUntil || row.allocationId) throw new Error('Unexpected dated/allocation-linked row before activation. Review existing deployment state.');
      if (!weekdays.includes(row.day || '') || !/^([01]\d|2[0-3]):[0-5]\d$/.test(row.startTime || '') || !/^([01]\d|2[0-3]):[0-5]\d$/.test(row.endTime || '') || row.endTime! <= row.startTime!) throw new Error('Review the weekday and HH:mm times.');
      pairs.set(`${row.classId}:${row.subjectId}:${row.lecturerId}`, { classId: row.classId, subjectId: row.subjectId, lecturerId: row.lecturerId });
    } catch (error) { issues.push({ id: String(row._id), message: error instanceof Error ? error.message : 'Review this teaching relationship.' }); }
  }
  for (let a = 0; a < rows.length; a++) for (let b = a + 1; b < rows.length; b++) {
    const left = rows[a], right = rows[b];
    const same = String(left.classId) === String(right.classId) || String(left.lecturerId) === String(right.lecturerId) || Boolean(normalizedRoom(left.room) && normalizedRoom(left.room) === normalizedRoom(right.room));
    if (same && left.day === right.day && left.startTime! < right.endTime! && right.startTime! < left.endTime!) issues.push({ id: String(right._id), message: 'An existing class, lecturer or room booking overlaps another weekly row. Review both rows before enabling.' });
  }
  const fingerprint = createHash('sha256').update(JSON.stringify({ universityId: String(universityId), zone, windowHours, rows: rows.map(row => ({ id: row._id, classId: row.classId, subjectId: row.subjectId, lecturerId: row.lecturerId, day: row.day, startTime: row.startTime, endTime: row.endTime, room: row.room, version: row.__v })) })).digest('hex');
  return { fingerprint, timeZone: zone, attendanceWindowHours: Number(windowHours), timetableRows: rows.length, allocationCount: pairs.size, issues, pairs: [...pairs.values()] };
}
