import { Router } from 'express';

import { createResource, deleteResource, getResource, listResources, updateResource } from '../controllers/resourceController.js';
import { authorizeRoles, protect } from '../middleware/authMiddleware.js';
import { authorizeResource } from '../middleware/accessControl.js';
import { maintenanceGuard } from '../middleware/maintenanceMiddleware.js';
import { portalOptions } from '../controllers/portalOptionsController.js';
import { academicOptions } from '../controllers/academicOptionsController.js';
import { universityOnboarding } from '../controllers/onboardingController.js';
import { saveTimetable, retireTimetable } from '../controllers/academicController.js';
import { dashboardSummary } from '../controllers/dashboardController.js';

const router = Router();

router.use(protect, maintenanceGuard);
router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.get('/summary', dashboardSummary);
router.get('/options', authorizeRoles('university_admin', 'lecturer', 'student'), portalOptions);
router.get('/options/:optionResource', academicOptions);
router.get('/universities/:id/onboarding', universityOnboarding);
router.post('/timetables', authorizeRoles('university_admin'), saveTimetable);
router.patch('/timetables/:id', authorizeRoles('university_admin'), saveTimetable);
router.delete('/timetables/:id', authorizeRoles('university_admin'), retireTimetable);
router.get('/:resource', authorizeResource('read'), listResources);
router.get('/:resource/:id', authorizeResource('read'), getResource);
router.post('/:resource', authorizeResource('create'), createResource);
router.patch('/:resource/:id', authorizeResource('update'), updateResource);
router.delete('/:resource/:id', authorizeResource('delete'), deleteResource);

export default router;
