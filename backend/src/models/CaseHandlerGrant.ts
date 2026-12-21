import mongoose, { Schema } from 'mongoose';
const schema = new Schema({
  universityId: { type: Schema.Types.ObjectId, required: true },
  userId: { type: Schema.Types.ObjectId, required: true },
  grantedByUserId: { type: Schema.Types.ObjectId, required: true },
  active: { type: Boolean, default: false },
}, { timestamps: true, autoIndex: false, autoCreate: false });
schema.index({ universityId: 1, userId: 1 }, { unique: true });
export default mongoose.model('CaseHandlerGrant', schema);
