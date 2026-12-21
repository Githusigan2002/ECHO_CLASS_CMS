import mongoose, { Schema } from "mongoose";
import { assessmentFields } from './courseworkFields.js';

const practicalSubmissionSchema = new Schema(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: "University",
      required: true,
    },
    practicalExerciseId: {
      type: Schema.Types.ObjectId,
      ref: "PracticalExercise",
      required: true,
    },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },
    fileUrl: String,
    fileIds: { type: [{ type: Schema.Types.ObjectId, ref: 'PrivateFile' }], default: undefined },
    submissionText: String,
    submittedAt: Date,
    ...assessmentFields,
    marks: Number,
    feedback: String,
    status: {
      type: String,
      enum: ["submitted", "late", "graded"],
      default: "submitted",
    },
  },
  { timestamps: true }
);

practicalSubmissionSchema.index({ universityId: 1, practicalExerciseId: 1, studentId: 1 }, { unique: true });
practicalSubmissionSchema.index({ universityId: 1, practicalExerciseId: 1, status: 1, _id: 1 }, { name: 'phase6_practical_assessment_queue' });

export default mongoose.model(
  "PracticalSubmission",
  practicalSubmissionSchema
);
