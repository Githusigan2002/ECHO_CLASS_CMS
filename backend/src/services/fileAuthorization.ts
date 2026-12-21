import mongoose from 'mongoose';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { AccessDenied, RequestError, resourcePermissions } from '../middleware/accessControl.js';
import { roleFilter } from '../middleware/resourceScope.js';
import { hasTeachingPair } from './teachingPolicy.js';
import { validateAcademicReference } from './academicIntegrity.js';
import Student from '../models/Student.js';
import Lecturer from '../models/Lecturer.js';
import AcademicClass from '../models/AcademicClass.js';
import Batch from '../models/Batch.js';
import Subject from '../models/Subject.js';
import Assignment from '../models/Assignment.js';
import PracticalExercise from '../models/PracticalExercise.js';
import AssignmentSubmission from '../models/AssignmentSubmission.js';
import PracticalSubmission from '../models/PracticalSubmission.js';
import LearningResource from '../models/LearningResource.js';
import HarassmentReport from '../models/HarassmentReport.js';
import { fileResources, type FileResource } from '../models/PrivateFile.js';

export const fileParents: Record<FileResource, any> = { resources: LearningResource, 'assignment-submissions': AssignmentSubmission, 'practical-submissions': PracticalSubmission, 'harassment-reports': HarassmentReport };
export const asId = (value: unknown): string => value && typeof value === 'object' && '_id' in value ? String((value as { _id: unknown })._id) : String(value || '');
export function validId(value: unknown): string { const id = asId(value); if (!/^[a-f0-9]{24}$/i.test(id)) throw new RequestError(400, 'A valid record ID is required.'); return id; }
export function fileResource(value: unknown): FileResource { if (!fileResources.includes(value as FileResource)) throw new RequestError(400, 'Unsupported private file purpose.'); return value as FileResource; }
export async function scopedFileParent(req: AuthenticatedRequest, resource: FileResource, id: unknown) {
  if (!req.user?.universityId || !resourcePermissions[resource]?.read.includes(req.user.role)) throw new AccessDenied();
  const scoped = Object.create(req) as AuthenticatedRequest;
  scoped.params = { ...req.params, resource };
  const record = await fileParents[resource].findOne({ $and: [await roleFilter(scoped), { _id: validId(id) }] }).lean();
  if (!record) throw new AccessDenied();
  return record;
}
export async function uploadContext(req: AuthenticatedRequest, resource: FileResource, input: Record<string, any>, record?: Record<string, any>): Promise<Record<string, string>> {
  const user = req.user!;
  if (!user.universityId || user.role === 'super_admin') throw new AccessDenied();
  const tenant = { universityId: user.universityId };
  if (resource === 'harassment-reports') {
    if (user.role !== 'student' || record && (asId(record.reportedByUserId) !== user.id || record.status !== 'submitted')) throw new AccessDenied('Only the reporter can add evidence before review starts.');
    return { reportedByUserId: user.id };
  }
  if (resource.endsWith('-submissions')) {
    if (user.role !== 'student') throw new AccessDenied();
    const student = await Student.findOne({ ...tenant, userId: user.id, status: 'active' }).lean();
    if (!student?.classId) throw new AccessDenied();
    const field = resource === 'assignment-submissions' ? 'assignmentId' : 'practicalExerciseId';
    const parentModel: any = resource === 'assignment-submissions' ? Assignment : PracticalExercise;
    const targetId = validId(record?.[field] ?? input[field]);
    const task = await parentModel.findOne({ ...tenant, _id: targetId, classId: student.classId, status: 'published' }).lean();
    if (!task || !await hasTeachingPair(req, { classId: task.classId, subjectId: task.subjectId, lecturerId: task.lecturerId })) throw new AccessDenied('The task is not available for new submissions.');
    const submission = record ?? await fileParents[resource].findOne({ ...tenant, [field]: targetId, studentId: student._id }).lean();
    if (submission && (asId(submission.studentId) !== String(student._id) || submission.status === 'graded' || submission.assessedAt || submission.draftAssessment)) throw new RequestError(409, 'Assessed or unavailable submissions cannot receive new files.');
    return { [field]: targetId, studentId: String(student._id) };
  }
  if (!['university_admin', 'lecturer'].includes(user.role)) throw new AccessDenied();
  const source = record ?? input;
  const classId = validId(source.classId), subjectId = validId(source.subjectId);
  const lecturer = user.role === 'lecturer' ? await Lecturer.findOne({ ...tenant, userId: user.id, status: 'active' }).lean() : await Lecturer.findOne({ ...tenant, _id: validId(source.lecturerId), status: 'active' }).lean();
  if (!lecturer || source.lecturerId && asId(source.lecturerId) !== String(lecturer._id)) throw new AccessDenied();
  const academicClass = await AcademicClass.findOne({ ...tenant, _id: classId }).lean();
  const batch = academicClass && await Batch.findOne({ ...tenant, _id: academicClass.batchId }).lean();
  const subject = batch && await Subject.findOne({ ...tenant, _id: subjectId, courseId: batch.courseId }).lean();
  if (!academicClass || !subject || !await hasTeachingPair(req, { classId, subjectId, lecturerId: lecturer._id })) throw new AccessDenied('Choose an active teaching allocation for this class and subject.');
  await validateAcademicReference('AcademicClass', academicClass, user.universityId);
  await validateAcademicReference('Subject', subject, user.universityId);
  return { classId, subjectId, lecturerId: String(lecturer._id) };
}
export const sameContext = (left: Record<string, unknown>, right: Record<string, unknown>) => Object.keys(left).length === Object.keys(right).length && Object.entries(left).every(([key, value]) => asId(value) === asId(right[key]));
export function rawFileIds(value: unknown, maximum: number): string[] {
  if (!Array.isArray(value) || value.length > maximum) throw new RequestError(400, `Choose at most ${maximum} private file${maximum === 1 ? '' : 's'}.`);
  const ids = value.map(validId);
  if (new Set(ids).size !== ids.length) throw new RequestError(400, 'Duplicate file attachments are not permitted.');
  return ids;
}
