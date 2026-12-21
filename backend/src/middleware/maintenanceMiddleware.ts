import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from './authMiddleware.js';
import SystemConfig from '../models/SystemConfig.js';

/**
 * maintenanceGuard — Express middleware that blocks all non-super_admin requests
 * when the platform is in maintenance mode.
 *
 * Mount AFTER requireDatabase and BEFORE individual route handlers.
 * Super admins always pass through so they can toggle the flag back off.
 */
export async function maintenanceGuard(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    // Super admins bypass maintenance mode entirely — they need to be able to deactivate it
    if (req.user?.role === 'super_admin') {
      next();
      return;
    }

    // Use findOne with lean() for the fastest possible read; this runs on every request.
    const config = await SystemConfig.findOne({ key: 'global' }).select('isMaintenanceMode maintenanceMessage').lean();

    if (config?.isMaintenanceMode) {
      res.status(503).json({
        success: false,
        maintenance: true,
        message: config.maintenanceMessage || 'The platform is currently under maintenance. Please check back soon.',
      });
      return;
    }

    next();
  } catch {
    // If the config lookup itself fails, let the request through rather than
    // permanently locking out all users due to a transient DB error.
    next();
  }
}
