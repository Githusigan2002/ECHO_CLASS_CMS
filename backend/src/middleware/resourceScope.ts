import type { Types } from 'mongoose';
import type { AuthenticatedRequest } from './authMiddleware.js';
import { AccessDenied } from './accessControl.js';
import Student from '../models/Student.js';
import Lecturer from '../models/Lecturer.js';
import { teachingRows, teachingPolicy } from '../services/teachingPolicy.js';
import Assignment from '../models/Assignment.js';
import PracticalExercise from '../models/PracticalExercise.js';
import { canHandleCases } from '../services/caseAccess.js';
import { announcementScope } from '../services/communications.js';

export async function academicProfile(req: AuthenticatedRequest): Promise<{ _id: Types.ObjectId; classId?: Types.ObjectId }> {
  const user = req.user!;
  const model: any = user.role === 'student' ? Student : Lecturer;
  const profile = await model.findOne({ universityId: user.universityId, userId: user.id }).lean();
  if (!profile) throw new AccessDenied('Your academic profile is not linked to this university.');
  return profile;
}

export async function roleFilter(req: AuthenticatedRequest): Promise<Record<string, unknown>> {
  const user = req.user!;
  const resource = String(req.params.resource);
  if (resource === 'universities') return user.role === 'super_admin' ? {} : { _id: user.universityId };
  if (resource === 'notifications') return { universityId: user.universityId ?? null, userId: user.id };
  if (resource === 'announcements') return announcementScope(req);
  if (user.role === 'super_admin') return { universityId: null }; // Platform notices only; policy denies other academic resources.
  const tenant = { universityId: user.universityId };
  if (resource === 'notifications') return { ...tenant, userId: user.id };
  // Welfare ownership does not depend on academic placement or timetable data.
  if (resource === 'harassment-reports' && user.role === 'student') return { ...tenant, reportedByUserId: user.id };
  if (resource === 'harassment-reports' && user.role === 'university_admin' && !(await canHandleCases(req))) throw new AccessDenied('Case details require an explicit designated-handler grant.');
  if (resource === 'feedback' && user.role === 'university_admin') return { ...tenant, isAnonymous: false };
  if (resource === 'announcements' && user.role === 'university_admin') {
    return { $or: [tenant, { universityId: null, targetRoles: { $in: ['all', 'university_admin'] }, publishedAt: { $lte: new Date() }, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }] };
  }
  if (user.role === 'university_admin') return tenant;
  const profile = await academicProfile(req);
  if (user.role === 'student') {
    if (resource === 'attendance') return { ...tenant, studentId: profile._id };
    if (!profile.classId) throw new AccessDenied('Your student profile has no assigned class.');
    if (resource === 'announcements') return { $and: [
      { $or: [tenant, { universityId: null }] },
      { targetRoles: { $in: ['all', 'student'] }, publishedAt: { $lte: new Date() }, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] },
      { $or: [{ targetClassId: null }, { targetClassId: profile.classId }] },
    ] };
    if (resource === 'feedback') return { ...tenant, submittedByUserId: user.id, isAnonymous: false };
    if (['attendance', 'grades', 'assignment-submissions', 'practical-submissions'].includes(resource)) return { ...tenant, studentId: profile._id, ...(resource === 'grades' ? { status: 'published' } : {}) };
    if (resource === 'classes') return { ...tenant, _id: profile.classId };
    if (resource === 'subjects') {
      const sessions = await teachingRows(req, { classId: profile.classId });
      return { ...tenant, _id: { $in: sessions.map(session => session.subjectId) } };
    }
    if (['timetables', 'assignments', 'practicals', 'resources'].includes(resource)) return { ...tenant, classId: profile.classId, ...(resource === 'resources' ? { isPublished: true } : resource !== 'timetables' ? { status: { $in: ['published', 'closed'] } } : {}) };
    throw new AccessDenied();
  }

  const durable = (await teachingPolicy(user.universityId))?.teachingPolicyVersion === 4;
  if (resource === 'attendance' && durable) return { ...tenant, lecturerId: profile._id };
  const sessions = await teachingRows(req, { lecturerId: profile._id });
  const pairs = sessions.map(session => ({ classId: session.classId, subjectId: session.subjectId }));
  const assigned = pairs.length ? { $or: pairs } : { _id: { $in: [] } };
  if (resource === 'announcements') return { $and: [
    { $or: [tenant, { universityId: null }] },
    { $or: [{ targetClassId: null }, { targetClassId: { $in: sessions.map(session => session.classId) } }] },
    { $or: [{ createdByUserId: user.id }, { targetRoles: { $in: ['all', 'lecturer'] }, publishedAt: { $lte: new Date() }, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }] },
  ] };
  if (resource === 'classes') return { ...tenant, _id: { $in: sessions.map(session => session.classId) } };
  if (resource === 'subjects') return { ...tenant, _id: { $in: sessions.map(session => session.subjectId) } };
  if (resource === 'timetables') return { ...tenant, lecturerId: profile._id, ...(durable ? { isActive: { $ne: false }, ...assigned } : {}) };
  if (resource === 'feedback') return { ...tenant, lecturerId: profile._id, isAnonymous: false, ...assigned };
  if (['assignments', 'practicals', 'resources'].includes(resource)) return { ...tenant, lecturerId: profile._id, ...assigned };
  if (['attendance', 'grades'].includes(resource)) {
    const students = await Student.find({ ...tenant, classId: { $in: sessions.map(session => session.classId) } }).select('_id classId').lean();
    return { ...tenant, ...(resource === 'attendance' ? { lecturerId: profile._id } : {}), ...(sessions.length ? { $or: sessions.map(session => ({ subjectId: session.subjectId, studentId: { $in: students.filter(student => String(student.classId) === String(session.classId)).map(student => student._id) } })) } : { _id: { $in: [] } }) };
  }
  if (['assignment-submissions', 'practical-submissions'].includes(resource)) {
    const parentModel: any = resource === 'assignment-submissions' ? Assignment : PracticalExercise;
    const parents: Array<{ _id: Types.ObjectId }> = await parentModel.find({ ...tenant, lecturerId: profile._id, ...assigned }).select('_id').lean();
    return { ...tenant, [resource === 'assignment-submissions' ? 'assignmentId' : 'practicalExerciseId']: { $in: parents.map(parent => parent._id) } };
  }
  throw new AccessDenied();
}

// A valid root record must never populate a foreign tenant's legacy/corrupt reference.
export function scopedPopulation(req: AuthenticatedRequest, paths: string[] = []) {
  const universityId = req.user!.universityId;
  const projection: Record<string, string> = {
    userId: 'firstName lastName name role', studentId: 'studentId classId', lecturerId: 'lecturerId title designation',
    createdByUserId: 'firstName lastName name role', facultyId: 'name code',
    departmentId: 'name code', courseId: 'name code', batchId: 'name academicYear',
    classId: 'name semester', targetClassId: 'name semester', subjectId: 'name code',
    assignmentId: 'title subjectId classId dueDate totalMarks status',
    practicalExerciseId: 'title subjectId classId dueDate totalMarks status',
  };
  return paths.map(path => ({ path, select: projection[path], match: path === 'createdByUserId' ? { $or: [{ universityId }, { universityId: null, role: 'super_admin' }] } : { universityId } }));
}
