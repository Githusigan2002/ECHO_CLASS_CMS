import { Router, Response } from 'express';
import { AuthenticatedRequest, authorizeRoles, protect } from '../middleware/authMiddleware.js';
import { maintenanceGuard } from '../middleware/maintenanceMiddleware.js';
import { askAcademicAssistant } from '../services/aiAssistantService.js';

const router = Router();

router.use(
  protect,
  maintenanceGuard,
  authorizeRoles('super_admin', 'university_admin', 'lecturer', 'student'),
);

router.post('/chat', async (req: AuthenticatedRequest, res: Response) => {
  res.set('Cache-Control', 'no-store');
  const result = await askAcademicAssistant(req, req.body?.message, req.body?.history);
  res.json({ success: true, data: result });
});

export default router;
