import type { ClientSession } from 'mongoose';
import University from '../models/University.js';
import TeachingAllocation from '../models/TeachingAllocation.js';
import Timetable from '../models/Timetable.js';
import Lecturer from '../models/Lecturer.js';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';

export function academicNow(req: AuthenticatedRequest): Date {
  return new Date(req.app?.locals.academicNow ? req.app.locals.academicNow() : Date.now());
}
export async function teachingPolicy(universityId: unknown, session?: ClientSession) {
  if (!universityId) return null;
  return University.findOne({ _id: universityId }, null, { session }).select('teachingPolicyVersion academicTimeZone attendanceWindowHours teachingEnabledAt').lean();
}
export async function teachingRows(req: AuthenticatedRequest, filter: Record<string, any>, session?: ClientSession): Promise<any[]> {
  const universityId = req.user!.universityId;
  const policy = await teachingPolicy(universityId, session);
  if (policy?.teachingPolicyVersion !== 4) return Timetable.find({ universityId, ...filter }, null, { session }).select('classId subjectId lecturerId').lean();
  if (req.user!.role === 'lecturer' && !(await Lecturer.findOne({ universityId, userId: req.user!.id, status: 'active' }, null, { session }).select('_id'))) return [];
  const now = academicNow(req);
  return TeachingAllocation.find({ $and: [{ universityId, status: 'active', validFrom: { $lte: now }, $or: [{ validUntil: null }, { validUntil: { $gt: now } }] }, filter] }, null, { session }).select('classId subjectId lecturerId').lean();
}
export async function hasTeachingPair(req: AuthenticatedRequest, filter: Record<string, any>) {
  if ((await teachingPolicy(req.user!.universityId))?.teachingPolicyVersion !== 4) return Boolean(await Timetable.exists({ universityId: req.user!.universityId, ...filter }));
  return (await teachingRows(req, filter)).length > 0;
}
