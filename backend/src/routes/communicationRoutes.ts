import { Router } from 'express';
import { protect, authorizeRoles, type AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { maintenanceGuard } from '../middleware/maintenanceMiddleware.js';
import { RequestError } from '../middleware/accessControl.js';
import Notification from '../models/Notification.js';
import CommunicationEvent from '../models/CommunicationEvent.js';
import { notificationDestination } from '../services/communications.js';
const router = Router();
router.use(protect, maintenanceGuard, (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.get('/notifications/unread', async (req: AuthenticatedRequest, res) => { res.json({ success: true, data: { unread: await Notification.countDocuments({ universityId: req.user!.universityId ?? null, userId: req.user!.id, isRead: false }) } }); });
router.get('/notifications/:id/destination', async (req, res) => { res.json({ success: true, data: await notificationDestination(req) }); });
router.get('/delivery', authorizeRoles('super_admin', 'university_admin'), async (req: AuthenticatedRequest, res) => {
  // No recipients, source IDs, titles or case metadata enter delivery monitoring.
  const filter = { universityId: req.user!.role === 'super_admin' ? null : req.user!.universityId };
  const [pending, failed, delivered] = await Promise.all([
    CommunicationEvent.countDocuments({ ...filter, state: 'pending' }),
    CommunicationEvent.countDocuments({ ...filter, state: 'pending', lastFailure: 'delivery_failed' }),
    CommunicationEvent.countDocuments({ ...filter, state: 'delivered' }),
  ]);
  res.json({ success: true, data: { pending, failed, delivered } });
});
router.post('/delivery/retry', authorizeRoles('super_admin', 'university_admin'), async (req: AuthenticatedRequest, res) => {
  if (Object.keys(req.body || {}).length) throw new RequestError(400, 'Retry does not accept recipient or event overrides.');
  await CommunicationEvent.updateMany({ universityId: req.user!.role === 'super_admin' ? null : req.user!.universityId, state: 'pending', lastFailure: 'delivery_failed' }, { $set: { retryAt: new Date() } });
  res.json({ success: true, message: 'Retained failed deliveries are scheduled for retry.' });
});
export default router;
