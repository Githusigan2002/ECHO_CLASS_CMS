import mongoose, { Schema } from "mongoose";
import { courseworkVersion } from './courseworkFields.js';

const learningResourceSchema = new Schema(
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
    resourceType: {
      type: String,
      enum: ["pdf", "document", "video", "link", "other"],
      default: "document",
    },
    fileUrl: String,
    fileIds: { type: [{ type: Schema.Types.ObjectId, ref: 'PrivateFile' }], default: undefined },
    externalUrl: String,
    isPublished: {
      type: Boolean,
      default: true,
    },
    version: courseworkVersion,
  },
  { timestamps: true }
);

learningResourceSchema.index({ universityId: 1, classId: 1, subjectId: 1, createdAt: -1 });

export default mongoose.model(
  "LearningResource",
  learningResourceSchema
);
