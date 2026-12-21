import mongoose, { type ClientSession } from 'mongoose';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { AccessDenied, RequestError } from '../middleware/accessControl.js';
import HarassmentReport from '../models/HarassmentReport.js';
import CaseHandlerGrant from '../models/CaseHandlerGrant.js';
import User from '../models/User.js';
import { lockCaseHandler } from './caseAccess.js';
import { lockAcademicScope } from './academicIntegrity.js';
import { recordAudit } from './audit.js';
import { academicNow } from './teachingPolicy.js';
import { onlyFields, boundedText } from './sensitiveValidation.js';
import { validId } from './fileAuthorization.js';
import { queueCommunication } from './communications.js';

export function visibleCase(req: AuthenticatedRequest, value: Record<string, any>) {
  if (req.user!.role === 'student') for (const field of ['adminNotes', 'internalNotes', 'caseHistory', 'assignedHandlerUserId']) delete value[field];
  return value;
}
export async function auditCaseRead(req: AuthenticatedRequest, resourceId?: unknown, externalSession?: ClientSession) {
  const run = async (session: ClientSession) => {
    if (req.user!.role === 'university_admin') await lockCaseHandler(req, session);
    else if (req.user!.role !== 'student') throw new AccessDenied();
    await recordAudit(req, { scope: 'sensitive', universityId: req.user!.universityId, action: resourceId ? 'case.read' : 'case.listed', resourceType: 'harassment_report', resourceId: resourceId || req.user!.id }, session);
  };
  if (externalSession) return run(externalSession);
  const session = await mongoose.startSession();
  try { await session.withTransaction(async () => { await lockAcademicScope(req.user!.universityId, session, true); await run(session); }); }
  finally { await session.endSession(); }
}
export async function prepareCaseWrite(req: AuthenticatedRequest, body: Record<string, any>, existing: any, session: ClientSession) {
  if (req.user!.role !== 'student') throw new RequestError(409, 'Use the designated-handler case workflow.');
  if (existing) {
    if (existing.status !== 'submitted') throw new AccessDenied('Reports under review cannot be changed.');
    if (req.body.expectedVersion !== Number(existing.version || 0)) throw new RequestError(409, 'The case changed. Refresh before saving.');
    body.version = Number(existing.version || 0) + 1;
  } else { body.status = 'submitted'; body.version = 0; }
  const combined = { ...existing, ...body };
  if (!['verbal', 'physical', 'sexual', 'bullying', 'discrimination', 'online', 'other'].includes(combined.category)) throw new RequestError(400, 'Choose a valid case category.');
  body.subject = boundedText(combined.subject, 300, true); body.description = boundedText(combined.description, 20000, true);
  if (combined.incidentDate) {
    const date = new Date(combined.incidentDate);
    if (!Number.isFinite(date.getTime()) || date > academicNow(req)) throw new RequestError(400, 'Choose a valid incident date that is not in the future.');
    body.incidentDate = date;
  }
  if (Object.hasOwn(body, 'isConfidential') && typeof body.isConfidential !== 'boolean') throw new RequestError(400, 'Confidentiality must be true or false.');
  // Session argument is part of the audited generic writer's transaction contract.
  if (!session.inTransaction()) throw new Error('Case writes require a transaction.');
}
export async function caseHandlers(req: AuthenticatedRequest) {
  onlyFields(req.query, []);
  const session = await mongoose.startSession(); let result;
  try { await session.withTransaction(async () => {
    await lockCaseHandler(req, session);
    const grants = await CaseHandlerGrant.find({ universityId: req.user!.universityId, active: true }, null, { session }).select('userId').lean();
    result = await User.find({ universityId: req.user!.universityId, role: 'university_admin', status: 'active', _id: { $in: grants.map(row => row.userId) } }, null, { session }).select('_id firstName lastName').limit(100).lean();
  }); return result; } finally { await session.endSession(); }
}
export async function updateCase(req: AuthenticatedRequest) {
  onlyFields(req.body, ['action', 'expectedVersion', 'status', 'message', 'handlerUserId']);
  const action = req.body.action;
  if (!['transition', 'internal-note', 'student-update', 'escalate'].includes(action)) throw new RequestError(400, 'Choose a supported case action.');
  const allowed = { transition: ['action', 'expectedVersion', 'status'], 'internal-note': ['action', 'expectedVersion', 'message'], 'student-update': ['action', 'expectedVersion', 'message'], escalate: ['action', 'expectedVersion', 'handlerUserId'] } as Record<string, string[]>;
  onlyFields(req.body, allowed[action]!);
  const session = await mongoose.startSession(); let result;
  try { await session.withTransaction(async () => {
    await lockAcademicScope(req.user!.universityId, session, true); await lockCaseHandler(req, session);
    const row = await HarassmentReport.findOne({ _id: validId(req.params.id), universityId: req.user!.universityId }, null, { session }).lean();
    if (!row) throw new AccessDenied();
    if (!Number.isSafeInteger(req.body.expectedVersion) || req.body.expectedVersion !== Number(row.version || 0)) throw new RequestError(409, 'The case changed. Refresh before saving.');
    if (['resolved', 'rejected'].includes(row.status)) throw new RequestError(409, 'Final cases are retained and read-only.');
    if ((row.caseHistory?.length || 0) >= 200) throw new RequestError(409, 'This case requires an operational retention review before more updates.');
    const now = academicNow(req), update: Record<string, any> = { version: Number(row.version || 0) + 1 };
    if (action === 'transition') {
      const transitions: Record<string, string[]> = { submitted: ['under_review', 'rejected'], under_review: ['resolved', 'rejected'] };
      if (!transitions[row.status]?.includes(req.body.status)) throw new RequestError(409, 'This case status transition is not permitted.');
      update.status = req.body.status;
    }
    if (action === 'internal-note' || action === 'student-update') {
      const message = boundedText(req.body.message, 4000, true);
      if (action === 'internal-note') update.internalNotes = [...(row.internalNotes || []), { message, actorUserId: req.user!.id, occurredAt: now }];
      else update.studentUpdates = [...(row.studentUpdates || []), { message, occurredAt: now }];
    }
    if (action === 'escalate') {
      const handlerUserId = validId(req.body.handlerUserId);
      if (!await User.exists({ _id: handlerUserId, universityId: req.user!.universityId, role: 'university_admin', status: 'active' }).session(session)) throw new AccessDenied('Choose a currently granted handler in this university.');
      const granted = await CaseHandlerGrant.updateOne({ userId: handlerUserId, universityId: req.user!.universityId, active: true }, { $inc: { __v: 1 } }, { session, timestamps: false });
      if (granted.matchedCount !== 1) throw new AccessDenied('Choose a currently granted handler in this university.');
      update.assignedHandlerUserId = handlerUserId;
    }
    update.caseHistory = [...(row.caseHistory || []), { action, previousStatus: row.status, status: update.status || row.status, ...(update.assignedHandlerUserId ? { handlerUserId: update.assignedHandlerUserId } : {}), actorUserId: req.user!.id, occurredAt: now }];
    result = await HarassmentReport.findOneAndUpdate({ _id: row._id, universityId: req.user!.universityId }, update, { returnDocument: 'after', session, runValidators: true }).lean();
    await recordAudit(req, { scope: 'sensitive', universityId: req.user!.universityId, action: action === 'escalate' ? 'case.escalated' : 'case.updated', resourceType: 'harassment_report', resourceId: row._id }, session);
    if (action === 'student-update' || action === 'transition') await queueCommunication(req, 'harassment-reports', result, row, session, 'case-update', [row.reportedByUserId]);
  }); return result; } finally { await session.endSession(); }
}
