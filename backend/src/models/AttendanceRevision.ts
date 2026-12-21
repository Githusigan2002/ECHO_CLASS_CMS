import mongoose, { Schema } from 'mongoose';

const schema = new Schema({
  universityId: { type: Schema.Types.ObjectId, ref: 'University', required: true },
  sessionId: { type: Schema.Types.ObjectId, ref: 'TeachingSession', required: true },
  studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
  actorUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  previousStatus: { type: String, enum: ['present', 'absent', 'late', 'excused', 'unmarked'], required: true },
  status: { type: String, enum: ['present', 'absent', 'late', 'excused'], required: true },
  previousRemarks: { type: String, maxlength: 500, default: '' },
  remarks: { type: String, maxlength: 500, default: '' },
  reason: { type: String, required: true, maxlength: 500 },
  occurredAt: { type: Date, required: true, immutable: true },
  version: { type: Number, required: true },
}, { versionKey: false, autoCreate: false, autoIndex: false });
schema.index({ universityId: 1, sessionId: 1, studentId: 1, occurredAt: -1 });
schema.pre('save', function () { if (!this.isNew) throw new Error('Attendance history is append-only.'); });
for (const action of ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace', 'deleteOne', 'deleteMany', 'findOneAndDelete'] as const) schema.pre(action, function () { throw new Error('Attendance history is append-only.'); });
export default mongoose.model('AttendanceRevision', schema);
