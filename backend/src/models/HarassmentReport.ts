import mongoose, { Schema } from "mongoose";

const harassmentReportSchema = new Schema(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: "University",
      required: true,
    },
    reportedByUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    category: {
      type: String,
      enum: [
        "verbal",
        "physical",
        "sexual",
        "bullying",
        "discrimination",
        "online",
        "other",
      ],
      required: true,
    },
    subject: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      required: true,
    },
    incidentDate: Date,
    evidenceUrls: [String],
    fileIds: { type: [{ type: Schema.Types.ObjectId, ref: 'PrivateFile' }], default: undefined },
    status: {
      type: String,
      enum: ["submitted", "under_review", "resolved", "rejected"],
      default: "submitted",
    },
    adminNotes: String,
    version: { type: Number, default: 0 },
    assignedHandlerUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    internalNotes: { type: [{ message: { type: String, maxlength: 4000 }, actorUserId: Schema.Types.ObjectId, occurredAt: Date }], default: undefined },
    studentUpdates: { type: [{ message: { type: String, maxlength: 4000 }, occurredAt: Date }], default: undefined },
    caseHistory: { type: [{ action: String, previousStatus: String, status: String, handlerUserId: Schema.Types.ObjectId, actorUserId: Schema.Types.ObjectId, occurredAt: Date }], default: undefined },
    isConfidential: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

harassmentReportSchema.index({ universityId: 1, status: 1, createdAt: -1 });

export default mongoose.model(
  "HarassmentReport",
  harassmentReportSchema
);
