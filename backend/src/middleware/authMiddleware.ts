import { NextFunction, Request, Response } from 'express';
import { Types } from 'mongoose';

import User, { UserRole } from '../models/User.js';
import University from '../models/University.js';
import { verifyToken } from '../utils/auth.js';
import { hasUsableIdentity } from '../services/identityEligibility.js';

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
  universityId: Types.ObjectId | null;
  sessionVersion?: number;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

export async function protect(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
  if (scheme !== 'Bearer' || !token) {
    res.status(401).json({ success: false, message: 'Authentication is required.' });
    return;
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    res.status(401).json({ success: false, message: 'Your session is invalid or expired.' });
    return;
  }

  const user = await User.findById(decoded.id).select('_id role universityId status +sessionVersion').lean();
  if (!user || user.status !== 'active') {
    res.status(401).json({ success: false, message: 'This account is inactive or no longer exists.' });
    return;
  }
  if (decoded.sessionVersion !== (user.sessionVersion ?? 0)) {
    res.status(401).json({ success: false, message: 'Your session has been revoked. Please sign in again.' });
    return;
  }
  if (!hasUsableIdentity(user)) {
    res.status(403).json({ success: false, message: 'This account requires an administrator to review its identity.' });
    return;
  }

  if (user.role !== 'super_admin' && (!user.universityId || !(await University.exists({ _id: user.universityId, status: 'active' })))) {
    res.status(403).json({ success: false, message: 'Your university account is not active.' });
    return;
  }

  req.user = { id: user._id.toString(), role: user.role, universityId: user.universityId ?? null, sessionVersion: user.sessionVersion ?? 0 };
  next();
}

export function authorizeRoles(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication is required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ success: false, message: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}
