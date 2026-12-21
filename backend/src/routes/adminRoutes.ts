import { Router, Response } from 'express';
import { AuthenticatedRequest, protect, authorizeRoles } from '../middleware/authMiddleware.js';
import SystemConfig from '../models/SystemConfig.js';
import mongoose from 'mongoose';
import { recordAudit } from '../services/audit.js';

const router = Router();

/**
 * GET /api/admin/system-config
 * Returns the current maintenance state. Only super administrators can read it.
 */
router.get(
  '/system-config',
  protect,
  authorizeRoles('super_admin'),
  async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      // getOrCreate the singleton
      let config = await SystemConfig.findOne({ key: 'global' }).lean();
      if (!config) {
        res.json({ success: true, data: { isMaintenanceMode: false, maintenanceMessage: '', updatedAt: null } });
        return;
      }
      res.json({
        success: true,
        data: {
          isMaintenanceMode: config.isMaintenanceMode,
          maintenanceMessage: config.maintenanceMessage,
          updatedAt: config.updatedAt,
        },
      });
    } catch (err) {
      console.error('[system-config GET]', err);
      res.status(500).json({ success: false, message: 'Failed to fetch system configuration.' });
    }
  },
);

/**
 * POST /api/admin/toggle-maintenance
 * Body: { isMaintenanceMode: boolean, maintenanceMessage?: string }
 * Only super_admin may call this.
 */
router.post(
  '/toggle-maintenance',
  protect,
  authorizeRoles('super_admin'),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { isMaintenanceMode, maintenanceMessage } = req.body as {
        isMaintenanceMode?: boolean;
        maintenanceMessage?: string;
      };

      if (typeof isMaintenanceMode !== 'boolean') {
        res.status(400).json({ success: false, message: 'isMaintenanceMode (boolean) is required.' });
        return;
      }

      const update: Record<string, unknown> = {
        isMaintenanceMode,
        updatedBy: req.user?.id,
      };
      if (maintenanceMessage !== undefined) update.maintenanceMessage = String(maintenanceMessage).trim();

      // Upsert: create the document on first call, update it on all subsequent calls
      const session = await mongoose.startSession();
      let config;
      try { await session.withTransaction(async () => {
      config = await SystemConfig.findOneAndUpdate(
        { key: 'global' },
        { $set: update },
        { returnDocument: 'after', upsert: true, runValidators: true, session },
      );
      await recordAudit(req, { scope: 'platform', universityId: null, action: 'maintenance.updated', resourceType: 'system_config', resourceId: config!._id }, session);
      }); } finally { await session.endSession(); }

      console.info(`[Maintenance] Mode set to ${isMaintenanceMode} by user ${req.user?.id}`);

      res.json({
        success: true,
        message: isMaintenanceMode
          ? 'Platform maintenance mode is now ACTIVE. Non-admin users will see the maintenance screen.'
          : 'Platform maintenance mode has been DEACTIVATED. All users can access the system.',
        data: {
          isMaintenanceMode: config!.isMaintenanceMode,
          maintenanceMessage: config!.maintenanceMessage,
          updatedAt: config!.updatedAt,
        },
      });
    } catch (err) {
      console.error('[toggle-maintenance] transaction failed');
      res.status(500).json({ success: false, message: 'Failed to update maintenance mode.' });
    }
  },
);

export default router;
