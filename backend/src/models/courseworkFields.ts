import { Schema } from 'mongoose';

const revision = new Schema({
  version: { type: Number, required: true },
  action: { type: String, enum: ['draft', 'released'], required: true },
  marks: { type: Number, required: true }, feedback: String, grade: String,
  actorUserId: { type: Schema.Types.ObjectId, required: true },
  reason: String, occurredAt: { type: Date, required: true },
  previousResult: { type: Schema.Types.Mixed, default: undefined },
}, { _id: false });
const draft = new Schema({ marks: Number, feedback: String, grade: String, reason: String }, { _id: false });
export const courseworkVersion = { type: Number, default: 0, min: 0 };
export const assessmentFields = {
  version: courseworkVersion,
  draftAssessment: { type: draft, default: undefined },
  assessmentHistory: { type: [revision], default: undefined },
  assessedAt: Date, releasedAt: Date,
  releasedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
};
