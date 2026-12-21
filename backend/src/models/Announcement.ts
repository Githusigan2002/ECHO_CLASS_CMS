import mongoose, { Schema } from "mongoose";

const announcementSchema = new Schema(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: "University",
      default: null,
    },
    createdByUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    targetRoles: [
      {
        type: String,
        enum: ["all", "super_admin", "university_admin", "lecturer", "student"],
      },
    ],
    targetClassId: {
      type: Schema.Types.ObjectId,
      ref: "AcademicClass",
      default: null,
    },
    priority: {
      type: String,
      enum: ["low", "normal", "high", "urgent"],
      default: "normal",
    },
    publishedAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: Date,
  },
  { timestamps: true }
);

announcementSchema.index({ universityId: 1, publishedAt: -1 });
announcementSchema.index({ universityId: 1, targetClassId: 1, publishedAt: -1 });

export default mongoose.model(
  "Announcement",
  announcementSchema
);
