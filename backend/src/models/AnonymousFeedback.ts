import mongoose, { Schema } from 'mongoose';

const options = { autoCreate: false, autoIndex: false, strict: 'throw', versionKey: false } as const;
const period = new Schema({
  universityId: { type: Schema.Types.ObjectId, ref: 'University', required: true },
  subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
  lecturerId: { type: Schema.Types.ObjectId, ref: 'Lecturer', required: true },
  label: { type: String, required: true, maxlength: 120 },
  academicYear: { type: String, required: true, maxlength: 40 },
  semester: { type: Number, required: true, min: 1, max: 20 },
  opensAt: { type: Date, required: true }, closesAt: { type: Date, required: true },
  state: { type: String, enum: ['open', 'finalized'], default: 'open' },
  version: { type: Number, default: 0 },
  summary: { type: new Schema({ rating: Number, teachingQuality: Number, communication: Number }, { _id: false }), default: null },
}, options);
period.index({ universityId: 1, lecturerId: 1, subjectId: 1, opensAt: 1 }, { name: 'phase7_feedback_periods' });
period.index({ universityId: 1, lecturerId: 1, subjectId: 1, academicYear: 1, semester: 1 }, { name: 'phase7_feedback_term', unique: true });
export const FeedbackPeriod = mongoose.model('FeedbackPeriod', period);

// No author, class, submission timestamp, receipt, token or eligibility reference.
const response = new Schema({
  universityId: { type: Schema.Types.ObjectId, required: true },
  periodId: { type: Schema.Types.ObjectId, ref: 'FeedbackPeriod', required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  teachingQuality: { type: Number, required: true, min: 1, max: 5 },
  communication: { type: Number, required: true, min: 1, max: 5 },
  comments: { type: String, maxlength: 2000, default: '' },
  moderation: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
}, options);
response.index({ universityId: 1, periodId: 1, moderation: 1, _id: 1 }, { name: 'phase7_feedback_moderation' });
export const AnonymousFeedbackResponse = mongoose.model('AnonymousFeedbackResponse', response);

// Participation in a period, never a reference to the submitted response.
const eligibility = new Schema({
  universityId: { type: Schema.Types.ObjectId, required: true },
  periodId: { type: Schema.Types.ObjectId, ref: 'FeedbackPeriod', required: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, options);
eligibility.index({ universityId: 1, periodId: 1, userId: 1 }, { unique: true, name: 'phase7_feedback_participation' });
export const FeedbackEligibility = mongoose.model('FeedbackEligibility', eligibility);
