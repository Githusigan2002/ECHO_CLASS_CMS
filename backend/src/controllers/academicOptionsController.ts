import { Response } from 'express';
import mongoose from 'mongoose';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { AccessDenied, RequestError } from '../middleware/accessControl.js';
import { roleFilter } from '../middleware/resourceScope.js';
import { resources } from './resourceController.js';
import Student from '../models/Student.js';
import Lecturer from '../models/Lecturer.js';
import User from '../models/User.js';
import { teachingRows } from '../services/teachingPolicy.js';
import AcademicClass from '../models/AcademicClass.js';
import Batch from '../models/Batch.js';
import { parseListQuery, pagination, stableSort, textSearch, literalSearch } from '../services/listQuery.js';

// Separate contract from legacy /options: one bounded, minimal named directory
// plus an independently authorized selected record, even outside the search page.
export async function academicOptions(req: AuthenticatedRequest, res: Response) {
  const resource = String(req.params.optionResource);
  const models: Record<string, any> = { ...Object.fromEntries(['universities', 'faculties', 'departments', 'programmes', 'batches', 'classes', 'subjects'].map(name => [name, resources[name].model])), students: Student, lecturers: Lecturer, users: User };
  const model = models[resource];
  if (!model) throw new RequestError(400, 'Unknown selection resource.');
  const role = req.user!.role;
  if (role === 'super_admin' ? resource !== 'universities' : resource === 'universities' || (!['university_admin'].includes(role) && ['faculties', 'departments', 'programmes', 'batches', 'users'].includes(resource))) throw new AccessDenied();
  const parentFields = ['facultyId', 'departmentId', 'courseId', 'batchId', 'classId', 'subjectId', 'lecturerId', 'studentId'];
  const query = parseListQuery(req.query, ['name', 'code', ...parentFields], ['selectedId']);
  if (req.query.selectedId && !mongoose.isValidObjectId(req.query.selectedId)) throw new RequestError(400, 'Invalid selected record ID.');
  // studentId/lecturerId here are profile references rather than directory keys.
  for (const field of parentFields) if (req.query[field] && !mongoose.isValidObjectId(req.query[field])) throw new RequestError(400, 'Invalid selection parent ID.');
  const tenant = { universityId: req.user!.universityId };
  let scope: Record<string, any> = role === 'super_admin' ? {} : tenant;
  if (role !== 'university_admin' && role !== 'super_admin') {
    if (['classes', 'subjects'].includes(resource)) scope = await roleFilter({ ...req, app: req.app, user: req.user, params: { resource } } as unknown as AuthenticatedRequest);
    else {
      const profile = role === 'student' ? await Student.findOne({ ...tenant, userId: req.user!.id }).lean() : await Lecturer.findOne({ ...tenant, userId: req.user!.id }).lean();
      if (!profile) throw new AccessDenied();
      const sessions = await teachingRows(req, role === 'student' ? { classId: (profile as any).classId } : { lecturerId: profile._id });
      if (resource === 'students') {
        if (role === 'student') throw new AccessDenied();
        scope = { ...tenant, classId: { $in: sessions.map(item => item.classId) } };
      } else scope = { ...tenant, _id: { $in: sessions.map(item => item.lecturerId) } };
    }
  }
  const parents: Record<string, unknown> = {};
  for (const field of parentFields) if (query.filters[field] && model.schema.path(field)) parents[field] = query.filters[field];
  if (resource === 'subjects' && (req.query.classId || req.query.studentId)) {
    let classId = req.query.classId ? String(req.query.classId) : undefined;
    if (req.query.studentId) {
      const studentScope = role === 'university_admin' ? tenant : { ...tenant, classId: { $in: (await teachingRows(req, { lecturerId: (await Lecturer.findOne({ ...tenant, userId: req.user!.id }).select('_id').lean())?._id })).map(item => item.classId) } };
      const student = await Student.findOne({ ...studentScope, _id: req.query.studentId }).select('classId').lean();
      if (!student) throw new AccessDenied();
      classId = String(student.classId);
    }
    const cls = await AcademicClass.findOne({ ...tenant, _id: classId }).select('batchId').lean();
    const batch = cls && await Batch.findOne({ ...tenant, _id: cls.batchId }).select('courseId').lean();
    if (!batch) throw new AccessDenied();
    parents.courseId = batch.courseId;
    if (role !== 'university_admin') parents._id = { $in: (await teachingRows(req, { classId, ...(role === 'lecturer' ? { lecturerId: (await Lecturer.findOne({ ...tenant, userId: req.user!.id }).select('_id').lean())?._id } : {}) })).map(item => item.subjectId) };
  }
  if (resource === 'lecturers' && role !== 'university_admin' && req.query.subjectId) parents._id = { $in: (await teachingRows(req, { subjectId: String(req.query.subjectId), ...(req.query.classId ? { classId: String(req.query.classId) } : {}) })).map(item => item.lecturerId) };
  const base = { $and: [scope, parents] };
  let search = textSearch(model, query.search);
  if (['students', 'lecturers'].includes(resource) && query.search) {
    const users = await User.find({ ...tenant, role: resource === 'students' ? 'student' : 'lecturer', $or: ['name', 'firstName', 'lastName', 'email'].map(field => ({ [field]: literalSearch(query.search) })) }).select('_id').lean();
    search = { $or: [search, { userId: { $in: users.map(user => user._id) } }] };
  }
  const selection = 'name code firstName lastName studentId lecturerId facultyId departmentId courseId batchId classId semester userId';
  const populate = (query: any) => ['students', 'lecturers'].includes(resource) ? query.populate({ path: 'userId', select: 'firstName lastName', match: { ...tenant, role: resource === 'students' ? 'student' : 'lecturer' } }) : query;
  const filter = { $and: [base, search] };
  const [items, total, selected] = await Promise.all([
    populate(model.find(filter).select(selection).sort(stableSort(query)).skip((query.page - 1) * query.limit).limit(query.limit)).lean(),
    model.countDocuments(filter),
    req.query.selectedId ? populate(model.findOne({ $and: [base, { _id: req.query.selectedId }] }).select(selection)).lean() : null,
  ]);
  const named = (record: any) => {
    if (!record) return null;
    const { userId, ...safe } = record;
    return { ...safe, name: record.name || [userId?.firstName ?? record.firstName, userId?.lastName ?? record.lastName].filter(Boolean).join(' ') || record.studentId || record.lecturerId || 'Unnamed account' };
  };
  res.json({ success: true, data: items.map(named), selected: named(selected), pagination: pagination(query, total) });
}
