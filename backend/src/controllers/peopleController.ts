import { Response } from 'express';
import mongoose from 'mongoose';

import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { authorizePeople, AccessDenied, RequestError } from '../middleware/accessControl.js';
import { scopedPopulation } from '../middleware/resourceScope.js';
import University from '../models/University.js';
import AcademicClass from '../models/AcademicClass.js';
import Batch from '../models/Batch.js';
import Course from '../models/Course.js';
import Department from '../models/Department.js';
import Lecturer from '../models/Lecturer.js';
import Student from '../models/Student.js';
import User, { UserRole } from '../models/User.js';
import { revokeDocumentSessions } from '../services/sessions.js';
import { recordPlacementChange, syncFutureRosters } from '../services/academicRoster.js';
import { recordAudit } from '../services/audit.js';
import { lockAcademicScope, validateAcademicReference } from '../services/academicIntegrity.js';
import { parseListQuery, pagination, stableSort, textSearch, literalSearch } from '../services/listQuery.js';

type PersonType = 'students' | 'lecturers' | 'university-admins' | 'super-admins';
const PERSON_TYPES = new Set<PersonType>(['students', 'lecturers', 'university-admins', 'super-admins']);

function personType(req: AuthenticatedRequest, res: Response): PersonType | null {
  let permitted = false;
  authorizePeople(req, res, () => { permitted = true; });
  if (!permitted) return null;
  if (req.params.id && !mongoose.isValidObjectId(req.params.id)) { res.status(400).json({ success: false, message: 'Invalid account ID.' }); return null; }
  if (Object.keys(req.body || {}).some(key => key.startsWith('$') || key.includes('.'))) throw new AccessDenied('Update operators are not permitted.');
  const type = String(req.params.type) as PersonType;
  if (PERSON_TYPES.has(type)) return type;
  res.status(404).json({ success: false, message: 'Unknown people resource.' });
  return null;
}

function tenantId(req: AuthenticatedRequest): mongoose.Types.ObjectId | null {
  return req.user?.universityId ?? null;
}

function modelFor(type: PersonType): any {
  if (type === 'students') return Student;
  if (type === 'lecturers') return Lecturer;
  return null;
}

function roleFor(type: PersonType): UserRole {
  if (type === 'super-admins') return 'super_admin';
  if (type === 'students') return 'student';
  if (type === 'lecturers') return 'lecturer';
  return 'university_admin';
}

function userFields(body: Record<string, unknown>, partial = false) {
  const result: Record<string, string | undefined> = {};
  for (const field of ['firstName', 'lastName', 'email', 'username', 'phone', 'address'] as const) {
    if (!partial || Object.prototype.hasOwnProperty.call(body, field)) {
      if (body[field] != null && typeof body[field] !== 'string') throw new RequestError(400, `${field} must be text.`, { [field]: 'Enter a text value.' });
      result[field] = body[field] == null ? undefined : String(body[field]).trim();
      if (field === 'email' && result[field] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result[field]!)) throw new RequestError(400, 'Enter a valid email address.', { email: 'Enter a valid email address.' });
      if (field === 'username' && !result[field]) result[field] = undefined;
    }
  }
  return result;
}

function profileFields(type: PersonType, body: Record<string, unknown>): Record<string, unknown> {
  if (Object.keys(body).some(key => key.startsWith('$') || key.includes('.'))) throw new AccessDenied('Update operators are not permitted.');
  const allowed = type === 'students'
    ? ['departmentId', 'courseId', 'batchId', 'classId', 'studentId', 'registrationNo', 'enrollmentDate', 'guardianName', 'guardianPhone', 'status']
    : ['departmentId', 'lecturerId', 'title', 'designation', 'qualifications', 'office', 'specialization', 'joiningDate', 'status'];
  return Object.fromEntries(allowed.filter(key => Object.hasOwn(body, key)).map(key => [key, body[key]]));
}

async function validateProfileReferences(type: PersonType, universityId: mongoose.Types.ObjectId | null, body: Record<string, unknown>, session?: mongoose.ClientSession): Promise<string | null> {
  if (type === 'university-admins' || type === 'super-admins') return null;
  if (!universityId) return 'A valid universityId is required.';
  const rules = type === 'students'
    ? [['departmentId', Department], ['courseId', Course], ['batchId', Batch], ['classId', AcademicClass]] as const
    : [['departmentId', Department]] as const;
  for (const [field, referenceModel] of rules) {
    const value = body[field];
    if (!value || !mongoose.isValidObjectId(value)) throw new RequestError(400, `${field} is required and must be a valid ObjectId.`, { [field]: 'Select an eligible parent record.' });
    const model: any = referenceModel;
    const reference = await model.findOne({ _id: value, universityId }, null, { session }).lean();
    if (!reference) throw new AccessDenied(`${field} is unavailable in your university.`);
    await validateAcademicReference(model.modelName, reference, universityId, session);
  }
  if (type === 'students') {
    if (!(await (Course as any).findOne({ _id: body.courseId, departmentId: body.departmentId, universityId }, null, { session }).select('_id'))) throw new RequestError(400, 'The programme does not belong to the selected department.', { courseId: 'The programme does not belong to the selected department.' });
    if (!(await (Batch as any).findOne({ _id: body.batchId, courseId: body.courseId, universityId }, null, { session }).select('_id'))) throw new RequestError(400, 'The batch does not belong to the selected programme.', { batchId: 'The batch does not belong to the selected programme.' });
    if (!(await (AcademicClass as any).findOne({ _id: body.classId, batchId: body.batchId, universityId }, null, { session }).select('_id'))) throw new RequestError(400, 'The class does not belong to the selected batch.', { classId: 'The class does not belong to the selected batch.' });
  }
  return null;
}

export async function listPeople(req: AuthenticatedRequest, res: Response): Promise<void> {
  const type = personType(req, res); if (!type) return;
  const profileModel = modelFor(type);
  const fields = profileModel ? ['status', 'studentId', 'lecturerId', 'registrationNo', 'departmentId', 'courseId', 'batchId', 'classId', 'designation'] : ['status', 'name', 'firstName', 'lastName', 'email'];
  const query = parseListQuery(req.query, fields, ['universityId']);
  if (req.query.universityId && (typeof req.query.universityId !== 'string' || !mongoose.isValidObjectId(req.query.universityId))) throw new RequestError(400, 'Invalid university ID.');
  if (req.user!.role !== 'super_admin' && req.query.universityId && String(req.query.universityId) !== String(tenantId(req))) throw new AccessDenied();
  const tenant = req.user!.role === 'super_admin' ? (req.query.universityId ? { universityId: req.query.universityId } : {}) : { universityId: tenantId(req) };
  const model = profileModel || User;
  let search = textSearch(model, query.search);
  if (profileModel && query.search) {
    const users = await User.find({ ...tenant, role: roleFor(type), $or: ['firstName', 'lastName', 'name', 'email', 'username'].map(field => ({ [field]: literalSearch(query.search) })) }).select('_id').lean();
    search = { $or: [search, { userId: { $in: users.map(user => user._id) } }] };
  }
  const filter = { $and: [tenant, ...(profileModel ? [] : [{ role: roleFor(type) }]), query.filters, search] };
  const peopleQuery = model.find(filter).sort(stableSort(query)).skip((query.page - 1) * query.limit).limit(query.limit);
  if (profileModel) {
    peopleQuery.populate({ path: 'userId', select: 'firstName lastName name email username phone address role status lastLoginAt', match: { ...tenant, role: roleFor(type) } }).populate(scopedPopulation(req, type === 'students' ? ['departmentId', 'courseId', 'batchId', 'classId'] : ['departmentId']));
  } else peopleQuery.select('firstName lastName name email username phone address role status lastLoginAt universityId createdAt').populate('universityId', 'name code');
  const [people, total] = await Promise.all([peopleQuery.lean(), model.countDocuments(filter)]);
  res.json({ success: true, data: people, pagination: pagination(query, total) });
}

export async function getPerson(req: AuthenticatedRequest, res: Response): Promise<void> {
  const type = personType(req, res); if (!type) return;
  const profileModel = modelFor(type);
  const role = roleFor(type);
  const filter = req.user?.role === 'super_admin' ? { _id: req.params.id } : { _id: req.params.id, universityId: tenantId(req) };
  const person = profileModel
    ? await profileModel.findOne(filter).populate({ path: 'userId', select: 'firstName lastName name email username phone address role status lastLoginAt', match: { universityId: tenantId(req), role } }).populate(scopedPopulation(req, type === 'students' ? ['departmentId', 'courseId', 'batchId', 'classId'] : ['departmentId'])).lean()
    : await User.findOne({ ...filter, role }).select('-password -resetOtp -resetToken').populate('universityId', 'name code').lean();
  if (!person) { res.status(403).json({ success: false, message: 'This account is unavailable or access is denied.' }); return; }
  res.json({ success: true, data: person });
}

export async function createPerson(req: AuthenticatedRequest, res: Response): Promise<void> {
  const type = personType(req, res); if (!type) return;

  if (type === 'super-admins') {
    if (req.user?.role !== 'super_admin') {
      res.status(403).json({ success: false, message: 'Only an existing super administrator can create another super administrator.' });
      return;
    }
    if (typeof req.body.password !== 'string' || req.body.password.length < 8) {
      res.status(400).json({ success: false, message: 'Password must be at least 8 characters long.' });
      return;
    }
    const userValues = {
      ...userFields(req.body),
      password: String(req.body.password),
      role: 'super_admin',
      universityId: null,
      status: 'active',
    };
    let createdUser: unknown;
    const session = await mongoose.startSession();
    try { await session.withTransaction(async () => {
      await lockAcademicScope(null, session);
      const user = new User(userValues);
      await user.save({ session });
      await recordAudit(req, { scope: 'platform', universityId: null, action: 'account.created', resourceType: 'user', resourceId: user._id }, session);
      createdUser = user;
    }); } finally { await session.endSession(); }
    res.status(201).json({ success: true, message: 'Super administrator created successfully.', data: createdUser });
    return;
  }

  if (req.body.accountStatus !== undefined && !['active', 'inactive'].includes(req.body.accountStatus)) throw new RequestError(400, 'Invalid account access status.', { accountStatus: 'Select active or inactive.' });
  const universityId = req.user?.role === 'super_admin' ? req.body.universityId : tenantId(req);
  if (!universityId || !mongoose.isValidObjectId(universityId)) {
    res.status(400).json({ success: false, message: 'A valid universityId is required.' }); return;
  }
  if (typeof req.body.password !== 'string' || req.body.password.length < 8) {
    res.status(400).json({ success: false, message: 'An initial password of at least 8 characters is required.' }); return;
  }

  const session = await mongoose.startSession();
  try {
    let created: unknown;
    await session.withTransaction(async () => {
      await lockAcademicScope(universityId, session);
      const referenceError = await validateProfileReferences(type, universityId, req.body, session);
      if (referenceError) throw new RequestError(400, referenceError);
      const user = new User({ ...userFields(req.body), password: String(req.body.password), role: roleFor(type), universityId, status: req.body.accountStatus === 'inactive' || (!req.body.accountStatus && req.body.status === 'inactive') ? 'inactive' : 'active' });
      await user.save({ session });
      if (type === 'university-admins') {
        created = user;
        await recordAudit(req, { scope: 'platform', universityId, action: 'account.created', resourceType: 'user', resourceId: user._id }, session);
        return;
      }
      const profileBody: Record<string, any> = { ...profileFields(type, req.body), universityId, userId: user._id };
      if (!String(profileBody.registrationNo ?? '').trim()) delete profileBody.registrationNo;
      for (const field of ['firstName', 'lastName', 'email', 'username', 'phone', 'address', 'password']) delete profileBody[field];
      const profileModel = modelFor(type)!;
      const profile = new profileModel(profileBody);
      if (type === 'students') await recordPlacementChange(req, profile, null, session);
      await profile.save({ session });
      if (type === 'students') await syncFutureRosters(req, profile, null, session);
      created = profile;
      await recordAudit(req, { scope: 'tenant', universityId, action: 'account.created', resourceType: type === 'students' ? 'student' : 'lecturer', resourceId: profile._id }, session);
    });
    res.status(201).json({ success: true, message: `${roleFor(type).replace('_', ' ')} created successfully.`, data: created });
  } finally {
    await session.endSession();
  }
}

export async function updatePerson(req: AuthenticatedRequest, res: Response): Promise<void> {
  const type = personType(req, res); if (!type) return;
  const person = await mutateLinkedPerson(req, type, 'account.updated', async (person, linkedUser, session) => {
    if (String(linkedUser._id) === req.user!.id && req.body.status === 'inactive') throw new AccessDenied('You cannot deactivate your own administrator account.');
    Object.assign(linkedUser, userFields(req.body, true));
    if (req.body.universityId && req.user?.role === 'super_admin' && String(req.body.universityId) !== String(linkedUser.universityId)) {
      throw new RequestError(409, 'University reassignment requires a separately reviewed account migration.');
    }
    if (Object.hasOwn(req.body, 'password')) {
      if (typeof req.body.password !== 'string' || req.body.password.length < 8) throw new RequestError(400, 'Password must be at least 8 characters long.');
      linkedUser.password = req.body.password;
    }
    const accountStatus = req.body.accountStatus ?? (['active', 'inactive'].includes(req.body.status) ? req.body.status : undefined);
    if (accountStatus !== undefined && !['active', 'inactive'].includes(accountStatus)) throw new RequestError(400, 'Invalid account access status.', { accountStatus: 'Select active or inactive.' });
    if (accountStatus) linkedUser.status = accountStatus;
    if (modelFor(type)) {
      const body = profileFields(type, req.body);
      if (Object.hasOwn(body, 'registrationNo') && !String(body.registrationNo ?? '').trim()) body.registrationNo = undefined;
      Object.assign(person, body);
      const referenceError = await validateProfileReferences(type, person.universityId, person.toObject(), session);
      if (referenceError) throw new RequestError(400, referenceError);
    }
  });
  res.json({ success: true, message: 'Account updated successfully.', data: person });
}

// Read again on every transaction retry; never reuse partially mutated documents.
async function mutateLinkedPerson(req: AuthenticatedRequest, type: PersonType, action: string, mutate: (person: any, user: any, session: mongoose.ClientSession) => Promise<void>) {
  const profileModel = modelFor(type);
  const role = roleFor(type);
  const filter = req.user?.role === 'super_admin' ? { _id: req.params.id } : { universityId: tenantId(req), _id: req.params.id };
  const scope = req.user!.role === 'super_admin' && type === 'university-admins' ? (await User.findOne({ ...filter, role }).select('universityId').lean())?.universityId : req.user!.universityId;
  const session = await mongoose.startSession();
  try {
    let result: unknown;
    await session.withTransaction(async () => {
      await lockAcademicScope(scope, session);
      const person = profileModel ? await profileModel.findOne(filter, null, { session }) : await User.findOne({ ...filter, role }, null, { session }).select('+sessionVersion');
      if (!person) throw new AccessDenied();
      const linkedUser = profileModel ? await User.findOne({ _id: person.userId, universityId: person.universityId, role }, null, { session }).select('+sessionVersion') : person;
      if (!linkedUser) throw new RequestError(409, 'The linked user account is missing or has an incompatible university or role.');
      const placementBefore = type === 'students' ? { classId: person.classId, status: person.status } : null;
      await mutate(person, linkedUser, session);
      if (type === 'students') await recordPlacementChange(req, person, placementBefore, session);
      if (linkedUser.isModified('status') && linkedUser.status === 'inactive' && ['super_admin', 'university_admin'].includes(role)) {
        if (String(linkedUser._id) === req.user!.id) throw new AccessDenied('You cannot deactivate your own administrator account.');
        const others = await User.findOne({ role, universityId: linkedUser.universityId ?? null, status: 'active', _id: { $ne: linkedUser._id } }, null, { session }).select('_id');
        if (!others) throw new RequestError(409, 'The last active administrator must be retained. Assign another active administrator first.');
      }
      if (linkedUser.isModified('password') || linkedUser.isModified('status')) revokeDocumentSessions(linkedUser);
      // Validate both halves before the first save, then persist sequentially in one transaction.
      await linkedUser.validate();
      if (profileModel) await person.validate();
      await linkedUser.save({ session });
      if (profileModel) await person.save({ session });
      if (type === 'students') await syncFutureRosters(req, person, placementBefore, session);
      await recordAudit(req, { scope: req.user!.role === 'super_admin' ? 'platform' : 'tenant', universityId: person.universityId ?? null, action, resourceType: type === 'students' ? 'student' : type === 'lecturers' ? 'lecturer' : 'user', resourceId: person._id }, session);
      result = person;
    });
    return result;
  } finally { await session.endSession(); }
}

export async function deactivatePerson(req: AuthenticatedRequest, res: Response): Promise<void> {
  const type = personType(req, res); if (!type) return;
  await mutateLinkedPerson(req, type, 'account.deactivated', async (person, user) => {
    if (String(user._id) === req.user!.id) throw new AccessDenied('You cannot deactivate your own administrator account.');
    user.status = 'inactive';
    if (modelFor(type)) person.status = 'inactive';
  });
  res.json({ success: true, message: 'Account deactivated. Related records were retained safely.' });
}

export async function reactivatePerson(req: AuthenticatedRequest, res: Response): Promise<void> {
  const type = personType(req, res); if (!type) return;
  await mutateLinkedPerson(req, type, 'account.reactivated', async (person, user) => {
    user.status = 'active';
    if (modelFor(type)) person.status = 'active';
  });
  res.json({ success: true, message: 'Account reactivated successfully.' });
}
