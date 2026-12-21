import mongoose, { Schema } from "mongoose";

const feedbackSchema = new Schema(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: "University",
      required: true,
    },
    lecturerId: {
      type: Schema.Types.ObjectId,
      ref: "Lecturer",
      required: true,
    },
    subjectId: {
      type: Schema.Types.ObjectId,
      ref: "Subject",
      required: true,
    },
    classId: {
      type: Schema.Types.ObjectId,
      ref: "AcademicClass",
      required: true,
    },
    submittedByUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    rating: {
      type: Number,
      min: 1,
      max: 5,
    },
    teachingQuality: {
      type: Number,
      min: 1,
      max: 5,
    },
    communication: {
      type: Number,
      min: 1,
      max: 5,
    },
    comments: String,
    isAnonymous: {
      type: Boolean,
      default: true,
    },
    academicYear: String,
    semester: Number,
  },
  { timestamps: true }
);

feedbackSchema.index({ universityId: 1, lecturerId: 1, subjectId: 1, createdAt: -1 });

export default mongoose.model("Feedback", feedbackSchema);
