import mongoose, { Schema } from 'mongoose';

const schema = new Schema({
  universityId: { type: Schema.Types.ObjectId, ref: 'University', required: true },
  classId: { type: Schema.Types.ObjectId, ref: 'AcademicClass', required: true },
  subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
  lecturerId: { type: Schema.Types.ObjectId, ref: 'Lecturer', required: true },
  validFrom: { type: Date, required: true },
  validUntil: Date,
  status: { type: String, enum: ['active', 'revoked'], default: 'active', required: true },
  source: { type: String, enum: ['administrator', 'reviewed-current-timetable'], required: true },
  createdByKind: { type: String, enum: ['user', 'migration'], default: 'user' },
  createdByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: function (this: { createdByKind?: string }): boolean { return this.createdByKind !== 'migration'; }, default: null },
  revokedAt: Date,
  revokeReason: { type: String, maxlength: 500 },
}, { timestamps: true, autoCreate: false, autoIndex: false });
schema.index({ universityId: 1, lecturerId: 1, status: 1, validFrom: 1 });
schema.index({ universityId: 1, classId: 1, subjectId: 1, status: 1 });
export default mongoose.model('TeachingAllocation', schema);
