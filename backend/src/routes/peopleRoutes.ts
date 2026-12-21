import { Router } from 'express';

import { createPerson, deactivatePerson, getPerson, listPeople, reactivatePerson, updatePerson } from '../controllers/peopleController.js';
import { authorizeRoles, protect } from '../middleware/authMiddleware.js';
import { authorizePeople } from '../middleware/accessControl.js';
import { maintenanceGuard } from '../middleware/maintenanceMiddleware.js';

const router = Router();
router.use(protect, authorizeRoles('super_admin', 'university_admin'), maintenanceGuard);
router.param('type', (req, res, next) => authorizePeople(req, res, next));
router.get('/:type', listPeople);
router.get('/:type/:id', getPerson);
router.post('/:type', createPerson);
router.patch('/:type/:id/reactivate', reactivatePerson);
router.patch('/:type/:id', updatePerson);
router.delete('/:type/:id', deactivatePerson);
export default router;
