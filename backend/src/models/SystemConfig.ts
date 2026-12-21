import mongoose, { Document, Schema } from 'mongoose';

/**
 * SystemConfig — a singleton document that stores global platform flags.
 * There is always exactly one record (key: 'global').
 */
export interface ISystemConfig extends Document {
  /** Unique singleton key — always 'global' */
  key: string;
  /** When true, all non-super_admin API calls return 503 */
  isMaintenanceMode: boolean;
  /** Human-readable message shown on the maintenance screen */
  maintenanceMessage: string;
  /** ID of the last super admin who toggled maintenance mode */
  updatedBy: mongoose.Types.ObjectId | null;
  updatedAt: Date;
}

const systemConfigSchema = new Schema<ISystemConfig>(
  {
    key: { type: String, default: 'global', unique: true, immutable: true },
    isMaintenanceMode: { type: Boolean, default: false },
    maintenanceMessage: {
      type: String,
      default: 'ECHO CLASS is currently undergoing scheduled maintenance. We will be back shortly.',
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

export const SystemConfig = mongoose.model<ISystemConfig>('SystemConfig', systemConfigSchema);
export default SystemConfig;
