import mongoose, { Schema } from 'mongoose';

// A domain transaction stores the recipient snapshot and event together. Delivery
// happens only after commit; deterministic notification IDs make retries harmless.
const schema = new Schema({
  universityId: { type: Schema.Types.ObjectId, default: null },
  resource: { type: String, required: true },
  resourceId: { type: Schema.Types.ObjectId, required: true },
  kind: { type: String, required: true },
  recipients: [{ type: Schema.Types.ObjectId, required: true }],
  availableAt: { type: Date, required: true },
  expiresAt: { type: Date, default: null },
  state: { type: String, enum: ['pending', 'delivered', 'expired'], default: 'pending' },
  attempts: { type: Number, default: 0 },
  retryAt: { type: Date, default: Date.now },
  deliveredAt: Date,
  lastFailure: { type: String, enum: ['delivery_failed'], default: undefined },
}, { timestamps: true, autoCreate: false, autoIndex: false });
schema.index({ state: 1, retryAt: 1, availableAt: 1 }, { name: 'phase7_delivery_queue' });
export default mongoose.model('CommunicationEvent', schema);
