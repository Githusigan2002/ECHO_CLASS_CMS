import mongoose, { Schema } from 'mongoose';

const schema = new Schema({
  notificationId: { type: Schema.Types.ObjectId, required: true },
  deviceId: { type: Schema.Types.ObjectId, required: true },
  userId: { type: Schema.Types.ObjectId, required: true },
  universityId: { type: Schema.Types.ObjectId, required: true },
  state: { type: String, enum: ['pending', 'sending', 'ticket', 'delivered', 'dropped', 'failed'], default: 'pending' },
  retryAt: { type: Date, default: Date.now },
  leaseUntil: Date,
  attempts: { type: Number, default: 0 },
  ticketId: String,
  lastError: { type: String, enum: ['transport', 'provider', 'unregistered', 'revoked', 'expired'], default: undefined },
  sentAt: Date,
  receiptAt: Date,
}, { timestamps: true, autoCreate: false, autoIndex: false });
schema.index({ state: 1, retryAt: 1 }, { name: 'push_retry_queue' });
schema.index({ state: 1, sentAt: 1 }, { name: 'push_receipt_queue' });
export default mongoose.model('PushDispatch', schema);
