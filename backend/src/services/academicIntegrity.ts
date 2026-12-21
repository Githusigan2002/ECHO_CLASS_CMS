import mongoose, { type ClientSession } from 'mongoose';
import University from '../models/University.js';
import SystemConfig from '../models/SystemConfig.js';
import Department from '../models/Department.js';
import Faculty from '../models/Faculty.js';
import Course from '../models/Course.js';
import Batch from '../models/Batch.js';
import AcademicClass from '../models/AcademicClass.js';
import Subject from '../models/Subject.js';
import { AccessDenied, RequestError } from '../middleware/accessControl.js';

// Every reference writer and hierarchy/delete operation takes this write lock
// before reading. Transactions alone would allow a concurrent insert/delete
// write skew. The existing version key avoids a new collection or migration.
export async function lockAcademicScope(universityId: unknown, session: ClientSession, requireActive = false) {
  if (universityId) {
    const result = await University.updateOne({ _id: universityId, ...(requireActive ? { status: 'active' } : {}) }, { $inc: { __v: 1 } }, { session, timestamps: false });
    if (result.matchedCount !== 1) throw new AccessDenied('The university is unavailable or inactive.');
  } else {
    await SystemConfig.updateOne({ key: 'global' }, { $inc: { __v: 1 } }, { session, upsert: true, timestamps: false });
  }
}

export const hierarchyParents: Record<string, { model: any; field: string; parent: string }> = {
  departments: { model: Faculty, field: 'facultyId', parent: 'faculties' },
  programmes: { model: Department, field: 'departmentId', parent: 'departments' },
  batches: { model: Course, field: 'courseId', parent: 'programmes' },
  classes: { model: Batch, field: 'batchId', parent: 'batches' },
  subjects: { model: Course, field: 'courseId', parent: 'programmes' },
};

export async function validateHierarchy(resource: string, body: Record<string, any>, universityId: unknown, session?: ClientSession) {
  let current = body;
  let rule = hierarchyParents[resource];
  while (rule) {
    const id = current[rule.field];
    if (typeof id !== 'string' && !(id instanceof mongoose.Types.ObjectId)) throw new RequestError(400, `${rule.field} must be a valid record ID.`, { [rule.field]: 'Select a valid parent.' });
    if (!mongoose.isValidObjectId(id)) throw new RequestError(400, `${rule.field} must be a valid record ID.`);
    const parent = await rule.model.findOne({ _id: id, universityId }, null, { session }).lean();
    if (!parent) throw new AccessDenied('The selected academic hierarchy is unavailable in your university.');
    current = parent;
    rule = hierarchyParents[rule.parent];
  }
}

// Derive references from registered model schemas, including resources,
// practicals, feedback and notices. Future declared references are protected too.
export async function assertUnreferenced(modelName: string, id: unknown, session: ClientSession) {
  for (const model of Object.values(mongoose.models)) {
    const paths = Object.entries(model.schema.paths).filter(([, path]) => path.options.ref === modelName).map(([name]) => name);
    if (!paths.length) continue;
    // Do not ignore corrupt foreign-tenant references or erase audit provenance.
    if (await model.findOne({ $or: paths.map(field => ({ [field]: id })) }, null, { session }).select('_id').lean()) {
      throw new RequestError(409, 'This record is referenced by other data. Keep it to preserve academic history.');
    }
  }
}

export async function validateAcademicReference(modelName: string, record: Record<string, any>, universityId: unknown, session?: ClientSession) {
  const names: Record<string, string> = { Department: 'departments', Course: 'programmes', Batch: 'batches', AcademicClass: 'classes', Subject: 'subjects' };
  if (names[modelName]) await validateHierarchy(names[modelName], record, universityId, session);
}

// Used by profile validation as well as generic academic writes.
export const academicModels = { Department, Faculty, Course, Batch, AcademicClass, Subject };
