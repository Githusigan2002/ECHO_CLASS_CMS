import mongoose, { Schema } from 'mongoose';

const member = new Schema({
  studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
  code: { type: String, required: true },
  name: { type: String, required: true },
}, { _id: false });
const schema = new Schema({
  universityId: { type: Schema.Types.ObjectId, ref: 'University', required: true },
  allocationId: { type: Schema.Types.ObjectId, ref: 'TeachingAllocation', required: true },
  timetableId: { type: Schema.Types.ObjectId, ref: 'Timetable', default: null },
  classId: { type: Schema.Types.ObjectId, ref: 'AcademicClass', required: true },
  subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
  lecturerId: { type: Schema.Types.ObjectId, ref: 'Lecturer', required: true },
  startsAt: { type: Date, required: true }, endsAt: { type: Date, required: true },
  timeZone: { type: String, required: true }, room: { type: String, trim: true, maxlength: 120 },
  status: { type: String, enum: ['scheduled', 'held', 'cancelled'], default: 'scheduled', required: true },
  roster: { type: [member], default: [] },
  rosterObservedAt: { type: Date, required: true },
  rosterSource: { type: String, enum: ['observed-current-placement'], default: 'observed-current-placement' },
  version: { type: Number, min: 0, default: 0, required: true },
  attendanceSavedAt: Date,
  markingDeadline: Date,
  stateReason: { type: String, maxlength: 500 },
  createdByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true, autoCreate: false, autoIndex: false });
schema.index({ universityId: 1, startsAt: 1, classId: 1 });
schema.index({ universityId: 1, lecturerId: 1, startsAt: -1 });
schema.index({ universityId: 1, 'roster.studentId': 1, status: 1 });
export default mongoose.model('TeachingSession', schema);
