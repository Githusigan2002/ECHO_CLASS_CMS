import type { Response } from 'express';
import mongoose from 'mongoose';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { AccessDenied, RequestError } from '../middleware/accessControl.js';
import University from '../models/University.js';
import User from '../models/User.js';

export async function universityOnboarding(req: AuthenticatedRequest, res: Response) {
  if (req.user!.role !== 'super_admin') throw new AccessDenied();
  if (!mongoose.isValidObjectId(req.params.id)) throw new RequestError(400, 'Invalid university ID.');
  const university = await University.findById(req.params.id).select('name code status').lean();
  if (!university) throw new AccessDenied();
  const filter = { universityId: university._id, role: 'university_admin' as const };
  const [administrators, activeAdministrators] = await Promise.all([User.countDocuments(filter), User.countDocuments({ ...filter, status: 'active' })]);
  res.json({ success: true, data: { universityId: university._id, institutionSaved: true, accessStatus: university.status, administrators, activeAdministrators, ready: university.status === 'active' && activeAdministrators > 0 } });
}
