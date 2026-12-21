import { NextFunction, Response } from 'express';
import mongoose from 'mongoose';

import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { AccessDenied, RequestError, requireResourcePermission, type ResourceAction } from '../middleware/accessControl.js';
import { recordFilter, writeBody } from '../middleware/resourceFields.js';
import { roleFilter, scopedPopulation } from '../middleware/resourceScope.js';
import AcademicClass from '../models/AcademicClass.js';
import Announcement from '../models/Announcement.js';
import Assignment from '../models/Assignment.js';
import AssignmentSubmission from '../models/AssignmentSubmission.js';
import Attendance from '../models/Attendance.js';
import Batch from '../models/Batch.js';
import Course from '../models/Course.js';
import Department from '../models/Department.js';
import Faculty from '../models/Faculty.js';
import Feedback from '../models/Feedback.js';
import Grade from '../models/Grade.js';
import HarassmentReport from '../models/HarassmentReport.js';
import LearningResource from '../models/LearningResource.js';
import Lecturer from '../models/Lecturer.js';
import Notification from '../models/Notification.js';
import PracticalExercise from '../models/PracticalExercise.js';
import PracticalSubmission from '../models/PracticalSubmission.js';
import Student from '../models/Student.js';
import Subject from '../models/Subject.js';
import Timetable from '../models/Timetable.js';
import University from '../models/University.js';
import User from '../models/User.js';
import { hasTeachingPair, teachingPolicy } from '../services/teachingPolicy.js';
import { recordAudit } from '../services/audit.js';
import { lockAcademicScope, validateHierarchy, hierarchyParents, assertUnreferenced, validateAcademicReference } from '../services/academicIntegrity.js';
import { parseListQuery, pagination, stableSort, textSearch } from '../services/listQuery.js';
import { bindPrivateFiles, hideLegacyFiles } from '../services/privateFiles.js';
import PrivateFile from '../models/PrivateFile.js';
import { prepareCourseworkWrite, visibleCoursework, courseworkNames, requireVersion } from '../services/coursework.js';
import { prepareAnnouncement, queueCommunication } from '../services/communications.js';
import { prepareCaseWrite, visibleCase, auditCaseRead } from '../services/cases.js';

type AnyModel = any;
type RefRule = { field: string; model: AnyModel; optional?: boolean };
type ResourceConfig = {
  model: AnyModel;
  refs?: RefRule[];
  populate?: string[];
  selfField?: 'studentId' | 'lecturerId' | 'userId';
  superOnly?: boolean;
};

export const resources: Record<string, ResourceConfig> = {
  universities: { model: University },
  faculties: { model: Faculty },
  departments: { model: Department, refs: [{ field: 'facultyId', model: Faculty }], populate: ['facultyId'] },
  programmes: { model: Course, refs: [{ field: 'departmentId', model: Department }], populate: ['departmentId'] },
  batches: { model: Batch, refs: [{ field: 'courseId', model: Course }], populate: ['courseId'] },
  classes: { model: AcademicClass, refs: [{ field: 'batchId', model: Batch }], populate: ['batchId'] },
  subjects: { model: Subject, refs: [{ field: 'courseId', model: Course }], populate: ['courseId'] },
  timetables: {
    model: Timetable,
    refs: [{ field: 'classId', model: AcademicClass }, { field: 'subjectId', model: Subject }, { field: 'lecturerId', model: Lecturer }],
    populate: ['classId', 'subjectId', 'lecturerId'],
    selfField: 'lecturerId',
  },
  attendance: {
    model: Attendance,
    refs: [{ field: 'studentId', model: Student }, { field: 'subjectId', model: Subject }, { field: 'lecturerId', model: Lecturer }],
    populate: ['studentId', 'subjectId', 'lecturerId'],
  },
  assignments: {
    model: Assignment,
    refs: [{ field: 'subjectId', model: Subject }, { field: 'classId', model: AcademicClass }, { field: 'lecturerId', model: Lecturer }],
    populate: ['subjectId', 'classId', 'lecturerId'],
    selfField: 'lecturerId',
  },
  'assignment-submissions': {
    model: AssignmentSubmission,
    refs: [{ field: 'assignmentId', model: Assignment }, { field: 'studentId', model: Student }],
    populate: ['assignmentId', 'studentId'],
    selfField: 'studentId',
  },
  practicals: {
    model: PracticalExercise,
    refs: [{ field: 'subjectId', model: Subject }, { field: 'classId', model: AcademicClass }, { field: 'lecturerId', model: Lecturer }],
    populate: ['subjectId', 'classId', 'lecturerId'],
    selfField: 'lecturerId',
  },
  'practical-submissions': {
    model: PracticalSubmission,
    refs: [{ field: 'practicalExerciseId', model: PracticalExercise }, { field: 'studentId', model: Student }],
    populate: ['practicalExerciseId', 'studentId'],
    selfField: 'studentId',
  },
  grades: {
    model: Grade,
    refs: [{ field: 'studentId', model: Student }, { field: 'subjectId', model: Subject }],
    populate: ['studentId', 'subjectId'],
    selfField: 'studentId',
  },
  resources: {
    model: LearningResource,
    refs: [{ field: 'subjectId', model: Subject }, { field: 'classId', model: AcademicClass }, { field: 'lecturerId', model: Lecturer }],
    populate: ['subjectId', 'classId', 'lecturerId'],
    selfField: 'lecturerId',
  },
  feedback: {
    model: Feedback,
    refs: [{ field: 'lecturerId', model: Lecturer }, { field: 'subjectId', model: Subject }, { field: 'classId', model: AcademicClass }, { field: 'submittedByUserId', model: User, optional: true }],
    populate: ['lecturerId', 'subjectId', 'classId'],
  },
  'harassment-reports': { model: HarassmentReport, refs: [{ field: 'reportedByUserId', model: User }], selfField: 'userId' },
  announcements: { model: Announcement, refs: [{ field: 'createdByUserId', model: User }, { field: 'targetClassId', model: AcademicClass, optional: true }], populate: ['createdByUserId', 'targetClassId'] },
  notifications: { model: Notification, refs: [{ field: 'userId', model: User }], populate: ['userId'], selfField: 'userId' },
};

function configFor(req: AuthenticatedRequest, res: Response, action: ResourceAction = 'read'): ResourceConfig | null {
  return requireResourcePermission(req, res, action) ? resources[String(req.params.resource)] : null;
}

async function validateReferences(req: AuthenticatedRequest, config: ResourceConfig, body: Record<string, unknown>, partial = false): Promise<string | null> {
  const universityId = req.user?.role === 'super_admin' ? body.universityId : req.user?.universityId;
  for (const ref of config.refs ?? []) {
    const value = body[ref.field];
    if (partial && value === undefined) continue;
    if (!value && ref.optional) continue;
    if (!value || !mongoose.isValidObjectId(value)) throw new RequestError(400, `${ref.field} must be a valid ObjectId.`, { [ref.field]: 'Select an eligible record.' });
    // Super-admin self-referencing fields (e.g. createdByUserId = req.user.id) don't need a universityId filter
    const platformAuthor = req.user?.role === 'super_admin' && ref.field === 'createdByUserId';
    const filter: Record<string, unknown> = platformAuthor ? { _id: value, universityId: null, role: 'super_admin' } : { _id: value, universityId };
    const referenced = await ref.model.findOne(filter).lean();
    if (!referenced) throw new AccessDenied(`${ref.field} is unavailable in your university.`);
    await validateAcademicReference(ref.model.modelName, referenced, universityId);
  }
  await validateHierarchy(String(req.params.resource), body, universityId);
  // Extra cross-entity consistency checks that cannot be expressed via simple FK existence
  const resource = String(req.params.resource);
  if (['timetables', 'assignments', 'practicals', 'resources', 'feedback'].includes(resource) && body.classId && body.subjectId) {
    const academicClass = await (AcademicClass as AnyModel).findOne({ _id: body.classId, universityId }).select('batchId').lean();
    const batch = academicClass && await (Batch as AnyModel).findOne({ _id: academicClass.batchId, universityId }).select('courseId').lean();
    if (!batch || !(await (Subject as AnyModel).exists({ _id: body.subjectId, courseId: batch.courseId, universityId }))) throw new RequestError(400, 'The subject is not part of the selected class programme.', { subjectId: 'Select a subject from the class programme.' });
  }
  if (['attendance', 'grades'].includes(resource) && body.studentId && body.subjectId) {
    const student = await (Student as AnyModel).findOne({ _id: body.studentId, universityId }).select('classId').lean();
    if (!student || !(await hasTeachingPair(req, { classId: student.classId, subjectId: body.subjectId, ...(resource === 'attendance' ? { lecturerId: body.lecturerId } : {}) }))) throw new AccessDenied('The student and subject must belong to the same assigned class.');
  }
  return null;
}

async function applyActorOwnership(req: AuthenticatedRequest, body: Record<string, any>): Promise<string | null> {
  if (!req.user || ['super_admin', 'university_admin'].includes(req.user.role)) return null;
  const resource = String(req.params.resource);
  const tenant = { universityId: req.user.universityId };
  if (req.user.role === 'student') {
    if (resource === 'harassment-reports') return null;
    const student = await Student.findOne({ ...tenant, userId: req.user.id }).lean();
    if (!student || !student.classId) return 'Your student profile or assigned class is missing.';
    if (resource === 'assignment-submissions') {
      const assignment = await Assignment.findOne({ ...tenant, _id: body.assignmentId, classId: student.classId }).lean();
      if (!assignment || assignment.status !== 'published') return 'This assignment is not open for submissions.';
      body.studentId = student._id;
      body.submittedAt = new Date();
      body.status = assignment.dueDate && assignment.dueDate < new Date() ? 'late' : 'submitted';
    }
    if (resource === 'practical-submissions') {
      const practical = await PracticalExercise.findOne({ ...tenant, _id: body.practicalExerciseId, classId: student.classId }).lean();
      if (!practical || practical.status !== 'published') return 'This practical is not open for submissions.';
      body.studentId = student._id;
      body.submittedAt = new Date();
      body.status = practical.dueDate < new Date() ? 'late' : 'submitted';
    }
    if (resource === 'feedback') {
      if (!(await hasTeachingPair(req, { classId: student.classId, lecturerId: body.lecturerId, subjectId: body.subjectId }))) return 'Select a lecturer and subject assigned to your class.';
      body.classId = student.classId;
      body.submittedByUserId = body.isAnonymous === false ? req.user.id : null;
    }
  }
  if (req.user.role === 'lecturer' && resource === 'announcements') {
    const lecturer = await Lecturer.findOne({ ...tenant, userId: req.user.id }).select('_id').lean();
    if (!lecturer || !body.targetClassId || !(await hasTeachingPair(req, { lecturerId: lecturer._id, classId: body.targetClassId }))) return 'Announcements must target one of your assigned classes.';
    const audience = Array.isArray(body.targetRoles) ? body.targetRoles : [body.targetRoles];
    if (!audience.length || audience.some((role: unknown) => role !== 'student')) return 'Lecturer announcements can target students in the assigned class only.';
  }
  if (req.user.role === 'lecturer' && ['attendance', 'assignments', 'practicals', 'resources'].includes(resource)) {
    const lecturer = await Lecturer.findOne({ ...tenant, userId: req.user.id }).select('_id').lean();
    if (!lecturer) return 'Your lecturer profile is missing.';
    body.lecturerId = lecturer._id;
    const student = resource === 'attendance' ? await Student.findOne({ ...tenant, _id: body.studentId }).select('classId').lean() : null;
    if (!(await hasTeachingPair(req, { lecturerId: lecturer._id, subjectId: body.subjectId, classId: resource === 'attendance' ? student?.classId ?? null : body.classId })) || (resource === 'attendance' && !student?.classId)) return 'The selected student, class and subject must belong to your assigned sessions.';
  }
  if (req.user.role === 'lecturer' && resource === 'grades') {
    const lecturer = await Lecturer.findOne({ ...tenant, userId: req.user.id }).select('_id').lean();
    const student = await Student.findOne({ ...tenant, _id: body.studentId }).select('classId').lean();
    if (!lecturer || !student?.classId || !(await hasTeachingPair(req, { lecturerId: lecturer._id, classId: student.classId, subjectId: body.subjectId }))) return 'You can grade only students in your assigned subject and class.';
  }
  return null;
}

function sanitizeStudentWrite(req: AuthenticatedRequest, body: Record<string, unknown>, updating: boolean): void {
  if (req.user?.role !== 'student') return;
  const resource = String(req.params.resource);
  const allowed: Record<string, string[]> = {
    'assignment-submissions': updating ? ['fileIds'] : ['assignmentId', 'fileIds'],
    'practical-submissions': updating ? ['fileIds', 'submissionText'] : ['practicalExerciseId', 'fileIds', 'submissionText'],
    feedback: updating ? ['rating', 'teachingQuality', 'communication', 'comments'] : ['lecturerId', 'subjectId', 'rating', 'teachingQuality', 'communication', 'comments', 'isAnonymous', 'academicYear', 'semester'],
    'harassment-reports': ['category', 'subject', 'description', 'incidentDate', 'fileIds', 'isConfidential'],
  };
  const fields = new Set(allowed[resource] ?? []);
  for (const key of Object.keys(body)) if (!fields.has(key) && key !== 'universityId') delete body[key];
}

function sanitizeLecturerUpdate(req: AuthenticatedRequest, body: Record<string, unknown>): void {
  if (req.user?.role !== 'lecturer') return;
  const allowed: Record<string, string[]> = {
    attendance: ['date', 'status', 'remarks'],
    assignments: ['title', 'description', 'dueDate', 'totalMarks', 'status'],
    'assignment-submissions': ['marks', 'feedback', 'status'],
    practicals: ['title', 'description', 'instructions', 'dueDate', 'totalMarks', 'status'],
    'practical-submissions': ['marks', 'feedback', 'status'],
    grades: ['marks', 'grade', 'feedback', 'status'],
    resources: ['title', 'description', 'resourceType', 'fileIds', 'externalUrl', 'isPublished'],
    announcements: ['title', 'message', 'targetRoles', 'targetClassId', 'priority', 'publishedAt', 'expiresAt'],
  };
  const fields = new Set(allowed[String(req.params.resource)] ?? []);
  for (const key of Object.keys(body)) if (!fields.has(key)) delete body[key];
}

function visibleRecord(req: AuthenticatedRequest, item: any) {
  const value = typeof item.toObject === 'function' ? item.toObject() : { ...item };
  if (req.params.resource === 'harassment-reports') visibleCase(req, value);
  if (req.user?.role === 'student' && String(req.params.resource).endsWith('-submissions') && value.status !== 'graded') { delete value.marks; delete value.feedback; }
  if (req.params.resource === 'feedback' && value.isAnonymous) delete value.submittedByUserId;
  return visibleCoursework(req, hideLegacyFiles(value, String(req.params.resource)));
}

async function auditedMutation(req: AuthenticatedRequest, action: 'created' | 'updated' | 'deleted', mutate: (session: mongoose.ClientSession) => Promise<any>) {
  const resource = String(req.params.resource);
  if (resource === 'attendance' && (await teachingPolicy(req.user!.universityId))?.teachingPolicyVersion === 4) throw new RequestError(409, 'Legacy attendance is read-only. Save attendance through a teaching session roster.');
  const session = await mongoose.startSession();
  try {
    let item: any;
    await session.withTransaction(async () => {
      const universityId = resource === 'universities' ? (action === 'created' ? null : req.params.id) : req.user!.universityId;
      await lockAcademicScope(universityId, session, resource !== 'universities' && Boolean(universityId));
      if (resource === 'attendance' && (await teachingPolicy(req.user!.universityId, session))?.teachingPolicyVersion === 4) throw new RequestError(409, 'Legacy attendance is read-only. Use a teaching session roster.');
      item = await mutate(session);
      if (!item) throw new AccessDenied();
      const scope = req.user!.role === 'super_admin' ? 'platform' : resource === 'harassment-reports' ? 'sensitive' : 'tenant';
      await recordAudit(req, { scope, universityId: resource === 'universities' ? item._id : req.user!.universityId ?? null, action: `${resource === 'universities' ? 'university' : resource === 'harassment-reports' ? 'case' : resource}.${action}`, resourceType: resource === 'universities' ? 'university' : resource === 'harassment-reports' ? 'harassment_report' : resource, resourceId: item._id }, session);
    });
    return item;
  } finally { await session.endSession(); }
}

export async function listResources(req: AuthenticatedRequest, res: Response): Promise<void> {
  const config = configFor(req, res); if (!config) return;
  const fields = Object.entries(config.model.schema.paths).filter(([, path]: [string, any]) => ['String', 'ObjectId', 'Boolean', 'Number'].includes(path.instance)).map(([name]) => name).filter(name => !['__v', '_id', 'universityId', 'submittedByUserId', 'reportedByUserId', 'assignedHandlerUserId', 'adminNotes', 'description', 'comments', 'message', 'fileUrl', 'evidenceUrls'].includes(name));
  const query = parseListQuery(req.query, req.user?.role === 'student' && (String(req.params.resource).endsWith('-submissions') || req.params.resource === 'grades') ? fields.filter(name => !['marks', 'feedback', 'grade', 'releasedByUserId'].includes(name)) : fields);
  const filter = { $and: [await roleFilter(req), query.filters, textSearch(config.model, query.search)] };
  const [items, total] = await Promise.all([
    config.model.find(filter).populate(scopedPopulation(req, config.populate)).sort(stableSort(query)).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    config.model.countDocuments(filter),
  ]);
  if (req.params.resource === 'harassment-reports') await auditCaseRead(req);
  res.json({ success: true, data: items.map((item: Record<string, unknown>) => visibleRecord(req, item)), pagination: pagination(query, total) });
}

export async function getResource(req: AuthenticatedRequest, res: Response): Promise<void> {
  const config = configFor(req, res); if (!config) return;
  if (!mongoose.isValidObjectId(req.params.id)) { res.status(400).json({ success: false, message: 'Invalid resource ID.' }); return; }
  const item = await config.model.findOne(recordFilter(await roleFilter(req), req.params.id)).populate(scopedPopulation(req, config.populate)).lean();
  if (!item) { res.status(403).json({ success: false, message: 'This record is unavailable or access is denied.' }); return; }
  if (req.params.resource === 'harassment-reports') await auditCaseRead(req, item._id);
  res.json({ success: true, data: visibleRecord(req, item) });
}

export async function createResource(req: AuthenticatedRequest, res: Response): Promise<void> {
  const config = configFor(req, res, 'create'); if (!config) return;
  if (req.params.resource === 'feedback' && req.body.isAnonymous !== false) throw new RequestError(409, 'Use a fixed anonymous feedback period for anonymous responses. Ordinary feedback requires isAnonymous=false.');
  const item = await auditedMutation(req, 'created', async session => {
  const body = writeBody(req);
  const requestedUniversityId = req.body.universityId;
  delete body._id; delete body.id; delete body.universityId; delete body.createdAt; delete body.updatedAt;
  const resource = String(req.params.resource);
  if (resource === 'universities' && req.user?.role !== 'super_admin') throw new AccessDenied('Only a super administrator can register a university.');
  if (resource !== 'universities') {
    if (resource === 'announcements' && req.user?.role === 'super_admin') {
      if (requestedUniversityId) throw new AccessDenied('Platform administrators publish global notices only.');
      body.universityId = null;
      body.targetClassId = null;
    } else {
      body.universityId = req.user?.role === 'super_admin' ? requestedUniversityId : req.user?.universityId;
      if (!body.universityId || !mongoose.isValidObjectId(body.universityId)) throw new RequestError(400, 'A valid universityId is required.');
    }
  }
  sanitizeStudentWrite(req, body, false);
  if (resource === 'feedback' && req.user?.role === 'student' && !body.isAnonymous) body.submittedByUserId = req.user.id;
  if (resource === 'harassment-reports') body.reportedByUserId = req.user?.id;
  if (resource === 'announcements') body.createdByUserId = req.user?.id;
  if (resource === 'notifications' && req.user?.role !== 'university_admin') body.userId = req.user?.id;
  if (resource === 'announcements' && req.user?.role === 'university_admin' && (Array.isArray(body.targetRoles) ? body.targetRoles : [body.targetRoles]).includes('super_admin')) throw new AccessDenied('University announcements cannot target platform administrators.');
  const ownershipError = await applyActorOwnership(req, body);
  if (ownershipError) throw new AccessDenied(ownershipError);
  const referenceError = await validateReferences(req, config, body);
  if (referenceError) throw new RequestError(400, referenceError);
  const recordId = new mongoose.Types.ObjectId();
  await prepareCourseworkWrite(req, body, null, session);
  if (resource === 'harassment-reports') await prepareCaseWrite(req, body, null, session);
  if (resource === 'announcements') await prepareAnnouncement(req, body, null, session);
  await bindPrivateFiles(req, resource, body, null, recordId, session);
  body._id = recordId;
  const created = (await config.model.create([body], { session }))[0];
  await queueCommunication(req, resource, created, null, session);
  return created;
  });
  res.status(201).json({ success: true, message: 'Record created successfully.', data: visibleRecord(req, item) });
}

export async function updateResource(req: AuthenticatedRequest, res: Response): Promise<void> {
  const config = configFor(req, res, 'update'); if (!config) return;
  const resource = String(req.params.resource);
  const ownNotification = resource === 'notifications';
  if (ownNotification && typeof req.body.isRead !== 'boolean') throw new RequestError(400, 'Read status must be true or false.');
  if (!mongoose.isValidObjectId(req.params.id)) throw new RequestError(400, 'Invalid resource ID.');
  const item = await auditedMutation(req, 'updated', async session => {
  const body = writeBody(req, true);
  if (resource === 'announcements' && req.user?.role === 'super_admin') {
    if (body.targetClassId) throw new AccessDenied('Platform notices cannot target individual academic classes.');
    body.targetClassId = null;
  }
  for (const field of ['_id', 'id', 'universityId', 'createdAt', 'updatedAt', 'userId', 'reportedByUserId', 'createdByUserId']) delete body[field];
  sanitizeStudentWrite(req, body, true);
  sanitizeLecturerUpdate(req, body);
  if (ownNotification) { for (const key of Object.keys(body)) delete body[key]; body.isRead = req.body.isRead === true; body.readAt = body.isRead ? new Date() : null; }
  // Cache roleFilter result — it executes multiple DB queries for lecturer/student roles
  // and must not be called twice to avoid inconsistency and double latency.
  const accessFilter = await roleFilter(req);
  const existing = await config.model.findOne(recordFilter(accessFilter, req.params.id)).lean();
  if (!existing) throw new AccessDenied();
  if (resource === 'announcements' && req.user?.role !== 'super_admin' && !existing.universityId) throw new AccessDenied('Platform notices are managed by the platform administrator.');
  if (req.user?.role === 'student' && resource.endsWith('-submissions')) {
    if (existing.status === 'graded') throw new RequestError(409, 'Graded submissions cannot be changed.');
    const submissionBody = { ...existing, ...body };
    const ownershipError = await applyActorOwnership(req, submissionBody);
    if (ownershipError) throw new AccessDenied(ownershipError);
    body.submittedAt = submissionBody.submittedAt; body.status = submissionBody.status;

  }

  // Enforce creator-only permissions on announcements and notifications
  if (resource === 'announcements' && req.user?.role !== 'super_admin') {
    if (existing.createdByUserId && String(existing.createdByUserId) !== req.user?.id) {
      throw new AccessDenied('Only the person who created this announcement can edit it.');
    }
  }
  if (resource === 'notifications' && req.user?.role !== 'super_admin') {
    if (existing.userId && String(existing.userId) !== req.user?.id) {
      throw new AccessDenied('You can only modify your own notifications.');
    }
  }

  if (req.user?.role === 'student' && resource === 'harassment-reports' && existing.status !== 'submitted') throw new AccessDenied('Reports under review cannot be changed.');
  if (resource === 'announcements' && req.user?.role === 'university_admin' && (Array.isArray(body.targetRoles) ? body.targetRoles : [body.targetRoles]).includes('super_admin')) throw new AccessDenied('University announcements cannot target platform administrators.');
  if (req.user?.role === 'lecturer') {
    const ownershipError = await applyActorOwnership(req, { ...existing, ...body });
    if (ownershipError) throw new AccessDenied(ownershipError);
  }
  const parent = hierarchyParents[resource];
  if (parent && Object.hasOwn(body, parent.field) && String(body[parent.field]) !== String(existing[parent.field])) await assertUnreferenced(config.model.modelName, existing._id, session);
  const referenceError = ownNotification ? null : await validateReferences(req, config, { ...existing, ...body }, true);
  if (referenceError) throw new RequestError(400, referenceError);
  await prepareCourseworkWrite(req, body, existing, session);
  if (resource === 'harassment-reports') await prepareCaseWrite(req, body, existing, session);
  if (resource === 'announcements') await prepareAnnouncement(req, body, existing, session);
  await bindPrivateFiles(req, resource, body, existing, existing._id, session);
  const updated = await config.model.findOneAndUpdate(recordFilter(accessFilter, req.params.id), body, { returnDocument: 'after', runValidators: true, session });
  await queueCommunication(req, resource, updated, existing, session);
  return updated;
  });
  if (!item) throw new AccessDenied();
  res.json({ success: true, message: 'Record updated successfully.', data: visibleRecord(req, item) });
}

export async function deleteResource(req: AuthenticatedRequest, res: Response): Promise<void> {
  const config = configFor(req, res, 'delete'); if (!config) return;
  const resource = String(req.params.resource);
  if (resource === 'universities' && req.user?.role !== 'super_admin') { res.status(403).json({ success: false, message: 'Only a super administrator can delete a university.' }); return; }
  if (!mongoose.isValidObjectId(req.params.id)) throw new RequestError(400, 'Invalid resource ID.');
  await auditedMutation(req, 'deleted', async session => {
  const filter = recordFilter(await roleFilter(req), req.params.id);
  const item = await config.model.findOne(filter);
  if (!item) throw new AccessDenied();
  if (courseworkNames.includes(resource)) {
    requireVersion(req.body?.expectedVersion, item);
    if (resource === 'grades' || resource.endsWith('-submissions') || ['assignments', 'practicals'].includes(resource) && item.status !== 'draft') throw new RequestError(409, 'Keep assessed or published academic records to preserve history.');
  }
  if (resource === 'announcements' && req.user?.role !== 'super_admin' && !item.universityId) throw new AccessDenied('Platform notices are managed by the platform administrator.');

  // Enforce creator-only permissions on announcements and notifications
  if (resource === 'announcements' && req.user?.role !== 'super_admin') {
    if (item.createdByUserId && String(item.createdByUserId) !== req.user?.id) {
      throw new AccessDenied('Only the person who created this announcement can delete it.');
    }
  }
  if (resource === 'notifications' && req.user?.role !== 'super_admin') {
    if (item.userId && String(item.userId) !== req.user?.id) {
      throw new AccessDenied('You can only delete your own notifications.');
    }
  }

  if (resource === 'resources' && await PrivateFile.findOne({ resource, parentId: item._id, state: 'attached' }, null, { session }).select('_id').lean()) throw new RequestError(409, 'This resource has retained private files. Keep it to preserve academic history.');
  await assertUnreferenced(config.model.modelName, item._id, session);
  await config.model.deleteOne(filter, { session });
  return item;
  });
  res.json({ success: true, message: 'Record deleted successfully.' });
}

export function handleApiError(error: unknown, _req: AuthenticatedRequest, res: Response, _next: NextFunction): void {
  const value = error as { name?: string; code?: number; message?: string; errors?: Record<string, { message: string }> };
  if (error instanceof AccessDenied) { res.status(403).json({ success: false, message: error.message }); return; }
  if (error instanceof RequestError) { res.status(error.status).json({ success: false, message: error.message, fields: error.fields }); return; }
  if (value.code === 11000) { res.status(409).json({ success: false, message: 'A record with this unique value already exists.', fields: Object.fromEntries(Object.keys((value as any).keyPattern ?? {}).map(field => [field, 'This value is already in use.'])) }); return; }
  if (value.name === 'ValidationError') { res.status(400).json({ success: false, message: Object.values(value.errors ?? {}).map((entry) => entry.message).join(' '), fields: Object.fromEntries(Object.entries(value.errors ?? {}).map(([key, entry]) => [key, entry.message])) }); return; }
  if (value.name === 'CastError') { res.status(400).json({ success: false, message: 'A referenced ID is invalid.' }); return; }
  console.error('[API error]', { name: value.name || 'Error', code: value.code });
  res.status(500).json({ success: false, message: 'Internal server error.' });
}
