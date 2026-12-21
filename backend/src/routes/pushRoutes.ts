import { Router } from 'express';
import { protect, authorizeRoles, type AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { maintenanceGuard } from '../middleware/maintenanceMiddleware.js';
import PushDevice from '../models/PushDevice.js';
import { pushReady, sealToken, tokenHash } from '../services/push.js';

const router = Router();
router.use(protect, maintenanceGuard, authorizeRoles('student', 'lecturer'));
router.use(async (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!await pushReady()) { res.status(503).json({ success: false, message: 'Native push is not yet available.' }); return; }
  next();
});
const validId = (value: unknown) => typeof value === 'string' && /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(value);
router.post('/status', async (req: AuthenticatedRequest, res) => {
  if (!validId(req.body?.deviceId)) { res.status(400).json({ success: false, message: 'Invalid device ID.' }); return; }
  const device = await PushDevice.findOne({ deviceId: req.body.deviceId, projectId: process.env.PUSH_PROJECT_ID, userId: req.user!.id, universityId: req.user!.universityId, sessionVersion: req.user!.sessionVersion, enabled: true }).select('registeredAt').lean();
  res.json({ success: true, data: { enabled: !!device, registeredAt: device?.registeredAt } });
});
router.post('/', async (req: AuthenticatedRequest, res) => {
  const { deviceId, token, projectId, platform, consent } = req.body || {};
  if (!validId(deviceId) || platform !== 'android' || consent !== true || projectId !== process.env.PUSH_PROJECT_ID || typeof token !== 'string' || !/^(Expo|Exponent)PushToken\[[\w-]{8,}\]$/.test(token)) {
    res.status(400).json({ success: false, message: 'Invalid push registration.' }); return;
  }
  try {
    const registeredAt = new Date();
    // Unique device and token indexes keep one active binding across account switches.
    await PushDevice.deleteMany({ projectId, $or: [{ tokenHash: tokenHash(token) }, { deviceId, userId: req.user!.id, universityId: req.user!.universityId! }] });
    await PushDevice.create({ universityId: req.user!.universityId!, userId: req.user!.id, sessionVersion: req.user!.sessionVersion, deviceId, projectId, tokenHash: tokenHash(token), tokenCipher: sealToken(token), platform, registeredAt, enabled: true });
    res.json({ success: true, data: { enabled: true, registeredAt } });
  } catch { res.status(503).json({ success: false, message: 'Push registration could not be confirmed.' }); }
});
router.delete('/', async (req: AuthenticatedRequest, res) => {
  if (!validId(req.body?.deviceId)) { res.status(400).json({ success: false, message: 'Invalid device ID.' }); return; }
  const result = await PushDevice.deleteOne({ deviceId: req.body.deviceId, projectId: process.env.PUSH_PROJECT_ID, userId: req.user!.id, universityId: req.user!.universityId });
  res.json({ success: true, data: { removed: result.deletedCount > 0 } });
});
export default router;
