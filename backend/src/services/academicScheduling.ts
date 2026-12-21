import type { ClientSession } from 'mongoose';
import TeachingAllocation from '../models/TeachingAllocation.js';
import TeachingSession from '../models/TeachingSession.js';
import Timetable from '../models/Timetable.js';
import AcademicClass from '../models/AcademicClass.js';
import Batch from '../models/Batch.js';
import Subject from '../models/Subject.js';
import Lecturer from '../models/Lecturer.js';
import { AccessDenied, RequestError } from '../middleware/accessControl.js';
import { validateHierarchy } from './academicIntegrity.js';
import { dateInZone, normalizedRoom, overlaps, wallInstant, weekdays, weeklyOccurrences } from './academicTime.js';

export async function validateTeachingPair(universityId: any, body: any, session?: ClientSession) {
  const cls = await AcademicClass.findOne({ _id: body.classId, universityId }, null, { session }).lean();
  const subject = await Subject.findOne({ _id: body.subjectId, universityId }, null, { session }).lean();
  const lecturer = await Lecturer.findOne({ _id: body.lecturerId, universityId }, null, { session }).populate({ path: 'userId', select: 'role universityId status', match: { universityId, role: 'lecturer' }, options: { session } }).lean();
  if (!cls || !subject || !lecturer || !(lecturer.userId as any)?.role || (lecturer.userId as any).status !== 'active' || lecturer.status !== 'active') throw new AccessDenied('The class, subject or active linked lecturer is unavailable in your university.');
  await validateHierarchy('classes', cls, universityId, session);
  await validateHierarchy('subjects', subject, universityId, session);
  const batch = await Batch.findOne({ _id: cls.batchId, universityId }, null, { session }).lean();
  if (String(batch?.courseId) !== String(subject.courseId)) throw new RequestError(400, 'The subject must belong to the class programme.', { subjectId: 'Choose a subject from the selected class programme.' });
  return { cls, subject, lecturer };
}
export async function requireAllocation(universityId: any, id: any, startsAt: Date, endsAt: Date, session: ClientSession) {
  const allocation = await TeachingAllocation.findOne({ _id: id, universityId, status: 'active', validFrom: { $lte: startsAt }, $or: [{ validUntil: null }, { validUntil: { $gte: endsAt } }] }, null, { session }).lean();
  if (!allocation) throw new AccessDenied('An active teaching allocation covering the whole session/date range is required.');
  await validateTeachingPair(universityId, allocation, session);
  return allocation;
}
const sameResource = (a: any, b: any) => String(a.classId) === String(b.classId) || String(a.lecturerId) === String(b.lecturerId) || Boolean(normalizedRoom(a.room) && normalizedRoom(a.room) === normalizedRoom(b.room));

// The caller holds the Phase 3 university write lock for every competing
// schedule, session, allocation and placement mutation, preventing write skew.
export async function assertNoScheduleConflict(universityId: any, candidate: any, occurrences: Array<{ startsAt: Date; endsAt: Date }>, session: ClientSession, exclude: { timetableId?: any; sessionId?: any; sourceTimetableId?: any } = {}) {
  const earliest = new Date(Math.min(...occurrences.map(row => row.startsAt.getTime())));
  const latest = new Date(Math.max(...occurrences.map(row => row.endsAt.getTime())));
  const lessons = await TeachingSession.find({ universityId, status: { $ne: 'cancelled' }, startsAt: { $lt: latest }, endsAt: { $gt: earliest }, ...(exclude.sessionId ? { _id: { $ne: exclude.sessionId } } : {}) }, null, { session }).lean();
  for (const lesson of lessons) {
    // A materialized occurrence is the same booking as its source weekly slot.
    if (exclude.timetableId && String(lesson.timetableId) === String(exclude.timetableId)) continue;
    if (sameResource(candidate, lesson) && occurrences.some(row => overlaps(row, lesson))) throw new RequestError(409, 'This booking overlaps an existing class, lecturer or room session.');
  }
  const rows = await Timetable.find({ universityId, isActive: { $ne: false }, ...(exclude.timetableId ? { _id: { $ne: exclude.timetableId } } : {}) }, null, { session }).lean();
  for (const row of rows) {
    if (exclude.sourceTimetableId && String(row._id) === String(exclude.sourceTimetableId)) continue;
    if (!sameResource(candidate, row)) continue;
    if (row.validFrom && row.validUntil && row.timeZone) {
      if (weeklyOccurrences(row).some(other => occurrences.some(current => overlaps(current, other)))) throw new RequestError(409, 'This booking overlaps an existing class, lecturer or room timetable.');
    } else {
      // Legacy rows carry no date validity. Treat their weekly occupancy as
      // ongoing until an administrator retires or gives them an explicit range.
      for (const current of occurrences) {
        const first = Date.parse(`${dateInZone(current.startsAt, candidate.timeZone)}T00:00:00Z`);
        const last = Date.parse(`${dateInZone(current.endsAt, candidate.timeZone)}T00:00:00Z`);
        for (let day = first; day <= last; day += 86400000) {
          const date = new Date(day).toISOString().slice(0, 10);
          if (weekdays[new Date(day).getUTCDay()] !== row.day) continue;
          if (!row.startTime || !row.endTime) throw new RequestError(409, 'A conflicting legacy timetable needs its times/date range reviewed.');
          const other = { startsAt: wallInstant(date, row.startTime, candidate.timeZone), endsAt: wallInstant(date, row.endTime, candidate.timeZone) };
          if (overlaps(current, other)) throw new RequestError(409, 'This booking overlaps an ongoing legacy timetable. Review or retire that timetable first.');
        }
      }
    }
  }
}
