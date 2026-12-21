import type { ClientSession, Types } from 'mongoose';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import AuditEvent from '../models/AuditEvent.js';

type Audit = { scope: 'platform' | 'tenant' | 'sensitive'; universityId: Types.ObjectId | string | null; action: string; resourceType: string; resourceId: unknown };
// Deliberately no payload/metadata parameter: secret/content values cannot enter the event.
export async function recordAudit(req: Pick<AuthenticatedRequest, 'user'>, event: Audit, session: ClientSession) {
  if (!req.user || !session.inTransaction()) throw new Error('Privileged audit requires an actor and an active transaction.');
  const document = new AuditEvent({ actorUserId: req.user.id, scope: event.scope, universityId: event.universityId, action: event.action, resourceType: event.resourceType, resourceId: event.resourceId });
  await document.save({ session });
}
