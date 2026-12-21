import mongoose, { Schema } from 'mongoose';

const schema = new Schema({
  universityId: { type: Schema.Types.ObjectId, required: true },
  userId: { type: Schema.Types.ObjectId, required: true },
  sessionVersion: { type: Number, required: true },
  deviceId: { type: String, required: true },
  projectId: { type: String, required: true },
  tokenHash: { type: String, required: true },
  tokenCipher: { type: String, required: true, select: false },
  platform: { type: String, enum: ['android'], required: true },
  registeredAt: { type: Date, required: true },
  enabled: { type: Boolean, default: true },
}, { timestamps: true, autoCreate: false, autoIndex: false });
schema.index({ deviceId: 1, projectId: 1 }, { unique: true, name: 'push_device_unique' });
schema.index({ tokenHash: 1, projectId: 1 }, { unique: true, name: 'push_token_unique' });
schema.index({ enabled: 1, userId: 1 }, { name: 'push_active_user' });
export default mongoose.model('PushDevice', schema);
