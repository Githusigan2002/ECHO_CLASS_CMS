import mongoose, { Schema } from 'mongoose';

// Separate from ambiguous subject/day legacy rows: their indexes and BSON stay intact.
const schema = new Schema({
  universityId: { type: Schema.Types.ObjectId, ref: 'University', required: true },
  sessionId: { type: Schema.Types.ObjectId, ref: 'TeachingSession', required: true },
  studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
  status: { type: String, enum: ['present', 'absent', 'late', 'excused'], required: true },
  remarks: { type: String, maxlength: 500, default: '' },
}, { timestamps: true, autoCreate: false, autoIndex: false });
schema.index({ universityId: 1, sessionId: 1, studentId: 1 }, { unique: true });
schema.index({ universityId: 1, studentId: 1, sessionId: 1 });
export default mongoose.model('SessionAttendance', schema);
