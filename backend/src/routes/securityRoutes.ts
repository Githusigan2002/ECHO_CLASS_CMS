import { Router } from 'express';
import mongoose from 'mongoose';
import { protect, authorizeRoles, type AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { AccessDenied, RequestError } from '../middleware/accessControl.js';
import { maintenanceGuard } from '../middleware/maintenanceMiddleware.js';
import AuditEvent from '../models/AuditEvent.js';
import CaseHandlerGrant from '../models/CaseHandlerGrant.js';
import HarassmentReport from '../models/HarassmentReport.js';
import User from '../models/User.js';
import { recordAudit } from '../services/audit.js';
import { canHandleCases } from '../services/caseAccess.js';
import { auditCaseRead } from '../services/cases.js';

const router = Router();
router.use(protect, maintenanceGuard);
router.get('/audit', authorizeRoles('super_admin', 'university_admin'), async (req: AuthenticatedRequest, res) => {
  const filter = req.user!.role === 'super_admin' ? { scope: 'platform' as const } : { scope: 'tenant' as const, universityId: req.user!.universityId };
  const page = Math.max(1, Math.min(100000, Math.floor(Number(req.query.page) || 1)));
  const limit = 50;
  const [events, total] = await Promise.all([AuditEvent.find(filter).select('actorUserId action resourceType resourceId occurredAt outcome').sort({ occurredAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(), AuditEvent.countDocuments(filter)]);
  res.set('Cache-Control', 'no-store').json({ success: true, data: events, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});
router.get('/case-audit', authorizeRoles('university_admin'), async (req: AuthenticatedRequest, res) => {
  if (!(await canHandleCases(req))) throw new AccessDenied('A designated case-handler grant is required.');
  const events = await AuditEvent.find({ scope: 'sensitive', universityId: req.user!.universityId }).select('actorUserId action resourceType resourceId occurredAt outcome').sort({ occurredAt: -1 }).limit(50).lean();
  await auditCaseRead(req);
  res.set('Cache-Control', 'no-store').json({ success: true, data: events });
});
router.get('/case-summary', authorizeRoles('university_admin'), async (req: AuthenticatedRequest, res) => {
  const canReadCases = await canHandleCases(req);
  const openReports = canReadCases ? await HarassmentReport.countDocuments({ universityId: req.user!.universityId, status: { $in: ['submitted', 'under_review'] } }) : null;
  res.set('Cache-Control', 'no-store').json({ success: true, data: { canReadCases, openReports } });
});
router.get('/case-handlers', authorizeRoles('super_admin'), async (req, res) => {
  const ids = req.query.userIds;
  if (ids !== undefined && (typeof ids !== 'string' || ids.split(',').length > 100 || ids.split(',').some(id => !mongoose.isValidObjectId(id)))) throw new RequestError(400, 'A bounded list of valid administrator IDs is required.');
  const grants = await CaseHandlerGrant.find(ids ? { userId: { $in: String(ids).split(',') } } : {}).select('userId universityId active').lean();
  res.set('Cache-Control', 'no-store').json({ success: true, data: grants });
});
router.patch('/case-handlers/:userId', authorizeRoles('super_admin'), async (req: AuthenticatedRequest, res) => {
  if (!mongoose.isValidObjectId(req.params.userId) || typeof req.body.active !== 'boolean') throw new RequestError(400, 'A valid university administrator ID and boolean active value are required.');
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const user = await User.findOne({ _id: req.params.userId, role: 'university_admin', universityId: { $ne: null } }, null, { session });
      if (!user?.universityId || (req.body.active && user.status !== 'active')) throw new AccessDenied('An active university administrator is required for a handler grant.');
      // Deterministic _id prevents duplicate grants even before secondary index deployment.
      const grant = await CaseHandlerGrant.findOneAndUpdate({ _id: user._id, userId: user._id, universityId: user.universityId }, { $set: { active: req.body.active, grantedByUserId: req.user!.id } }, { session, returnDocument: 'after', upsert: true, runValidators: true });
      await recordAudit(req, { scope: 'platform', universityId: user.universityId, action: req.body.active ? 'case_handler.granted' : 'case_handler.revoked', resourceType: 'case_handler_grant', resourceId: grant!._id }, session);
    });
    res.json({ success: true, message: req.body.active ? 'Case-handler access granted.' : 'Case-handler access revoked.' });
  } finally { await session.endSession(); }
});
export default router;
