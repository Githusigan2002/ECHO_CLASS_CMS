import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import CaseHandlerGrant from '../models/CaseHandlerGrant.js';
import type { ClientSession } from 'mongoose';
import { AccessDenied } from '../middleware/accessControl.js';
export async function canHandleCases(req: AuthenticatedRequest): Promise<boolean> {
  const user = req.user;
  return Boolean(user?.role === 'university_admin' && user.universityId && await CaseHandlerGrant.exists({ universityId: user.universityId, userId: user.id, active: true }));
}

// Reads and mutations serialize with grant revocation, including file downloads.
export async function lockCaseHandler(req: AuthenticatedRequest, session: ClientSession) {
  const user = req.user;
  if (user?.role !== 'university_admin' || !user.universityId) throw new AccessDenied();
  const result = await CaseHandlerGrant.updateOne({ universityId: user.universityId, userId: user.id, active: true }, { $inc: { __v: 1 } }, { session, timestamps: false });
  if (result.matchedCount !== 1) throw new AccessDenied('A current designated-handler grant is required.');
}
