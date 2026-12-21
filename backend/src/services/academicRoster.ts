import type { ClientSession } from 'mongoose';
import Student from '../models/Student.js';
import AcademicClass from '../models/AcademicClass.js';
import Batch from '../models/Batch.js';
import Course from '../models/Course.js';
import TeachingSession from '../models/TeachingSession.js';
import { RequestError } from '../middleware/accessControl.js';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { academicNow, teachingPolicy } from './teachingPolicy.js';

export async function classRoster(universityId: any, classId: any, session: ClientSession) {
  const cls = await AcademicClass.findOne({ _id: classId, universityId }, null, { session }).lean();
  const batch = cls && await Batch.findOne({ _id: cls.batchId, universityId }, null, { session }).lean();
  const course = batch && await Course.findOne({ _id: batch.courseId, universityId }, null, { session }).lean();
  if (!course) throw new RequestError(409, 'The class hierarchy needs administrative review.');
  const students = await Student.find({ universityId, classId, status: 'active' }, null, { session }).select('studentId userId departmentId courseId batchId classId').populate({ path: 'userId', select: 'firstName lastName', match: { universityId, role: 'student' }, options: { session } }).sort({ studentId: 1, _id: 1 }).lean();
  if (students.length > 500) throw new RequestError(409, 'This roster exceeds the supported 500-student atomic save limit. Split the class before scheduling.');
  return students.map(student => {
    const user = student.userId as any;
    if (!user?.firstName || !user.lastName || String(student.batchId) !== String(batch!._id) || String(student.courseId) !== String(course._id) || String(student.departmentId) !== String(course.departmentId)) throw new RequestError(409, 'A class member has an incompatible account or placement. Review the student directory before scheduling.');
    return { studentId: student._id, code: student.studentId, name: `${user.firstName} ${user.lastName}` };
  });
}

// Existing documents gain evidence only when an actual administrator changes
// placement. No enrollment start date or previous class is reconstructed.
export async function recordPlacementChange(req: AuthenticatedRequest, person: any, before: { classId?: unknown; status?: string } | null, session: ClientSession) {
  if ((await teachingPolicy(person.universityId, session))?.teachingPolicyVersion !== 4) return;
  if (before && String(before.classId) === String(person.classId) && before.status === person.status) return;
  const reason = typeof req.body?.placementReason === 'string' ? req.body?.placementReason.trim() : '';
  if (before && (!reason || reason.length > 500)) throw new RequestError(400, 'A placement/status change reason is required.', { placementReason: 'Explain this placement or academic status change (up to 500 characters).' });
  if (!person.placementHistory) person.placementHistory = [];
  person.placementHistory.push({ previousClassId: before?.classId ?? undefined, classId: person.classId, previousStatus: before?.status, status: person.status, observedAt: academicNow(req), actorUserId: req.user!.id, reason: reason || 'New student placement observed at provisioning.' });
}

export async function syncFutureRosters(req: AuthenticatedRequest, person: any, before: { classId?: unknown; status?: string } | null, session: ClientSession) {
  if ((await teachingPolicy(person.universityId, session))?.teachingPolicyVersion !== 4) return;
  if (before && String(before.classId) === String(person.classId) && before.status === person.status) return;
  const now = academicNow(req);
  const ids = [...new Set([before?.classId, person.classId].filter(Boolean).map(String))];
  const future = await TeachingSession.find({ universityId: person.universityId, classId: { $in: ids }, status: 'scheduled', startsAt: { $gt: now } }, null, { session });
  for (const lesson of future) {
    lesson.set('roster', await classRoster(person.universityId, lesson.classId, session));
    lesson.rosterObservedAt = now;
    lesson.version++;
    await lesson.save({ session });
  }
}
