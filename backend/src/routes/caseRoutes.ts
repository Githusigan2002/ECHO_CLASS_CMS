import { Router } from 'express';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { maintenanceGuard } from '../middleware/maintenanceMiddleware.js';
import { caseHandlers, updateCase } from '../services/cases.js';
const router = Router();
router.use(protect, maintenanceGuard, authorizeRoles('university_admin'), (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.get('/handlers', async (req, res) => { res.json({ success: true, data: await caseHandlers(req) }); });
router.post('/:id/actions', async (req, res) => { res.json({ success: true, data: await updateCase(req) }); });
export default router;
