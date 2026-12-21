import mongoose, { Schema } from "mongoose";
import { courseworkVersion } from './courseworkFields.js';

const practicalExerciseSchema = new Schema(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: "University",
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
    lecturerId: {
      type: Schema.Types.ObjectId,
      ref: "Lecturer",
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    description: String,
    instructions: String,
    dueDate: {
      type: Date,
      required: true,
    },
    totalMarks: {
      type: Number,
      default: 100,
    },
    status: {
      type: String,
      enum: ["draft", "published", "closed"],
      default: "draft",
    },
    version: courseworkVersion, publishedAt: Date, closedAt: Date,
  },
  { timestamps: true }
);

practicalExerciseSchema.index({ universityId: 1, classId: 1, subjectId: 1, dueDate: -1 });

export default mongoose.model(
  "PracticalExercise",
  practicalExerciseSchema
);
