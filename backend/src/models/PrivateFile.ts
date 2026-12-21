import mongoose, { Schema } from 'mongoose';

export const fileResources = ['resources', 'assignment-submissions', 'practical-submissions', 'harassment-reports'] as const;
export type FileResource = typeof fileResources[number];
const schema = new Schema({
  universityId: { type: Schema.Types.ObjectId, ref: 'University', required: true, immutable: true },
  ownerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  resource: { type: String, enum: fileResources, required: true, immutable: true },
  context: { type: Schema.Types.Mixed, required: true, immutable: true },
  parentId: { type: Schema.Types.ObjectId },
  requestKey: { type: String, required: true, immutable: true, select: false },
  objectKey: { type: String, required: true, immutable: true, select: false },
  storeId: { type: String, required: true, immutable: true, select: false },
  name: { type: String, required: true, immutable: true },
  size: { type: Number, required: true, immutable: true },
  sha256: { type: String, required: true, immutable: true, select: false },
  mediaType: String,
  state: { type: String, enum: ['pending', 'processing', 'ready', 'attached', 'rejected', 'cancelled', 'deleting', 'deleted'], default: 'pending', required: true },
  lease: { type: String, select: false },
  leaseUntil: Date,
  expiresAt: { type: Date, required: true },
  scannedAt: Date,
  scanner: String,
  attachedAt: Date,
  detachedAt: Date,
  cancelledAt: Date,
  deletedAt: Date,
}, { timestamps: true, autoCreate: false, autoIndex: false });
schema.index({ universityId: 1, ownerUserId: 1, requestKey: 1 }, { unique: true, name: 'phase5_upload_request_unique' });
schema.index({ state: 1, expiresAt: 1 }, { name: 'phase5_orphan_cleanup' });
schema.index({ universityId: 1, resource: 1, parentId: 1 }, { name: 'phase5_parent_files' });
export default mongoose.model('PrivateFile', schema);
