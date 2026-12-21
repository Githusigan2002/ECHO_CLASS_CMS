import mongoose, { Schema } from "mongoose";

const notificationSchema = new Schema(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: "University",
      default: null,
    },
    userId: {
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
    type: {
      type: String,
      enum: [
        "general",
        "assignment",
        "attendance",
        "grade",
        "announcement",
        "practical",
      ],
      default: "general",
    },
    relatedResource: { type: String, default: null },
    eventId: { type: Schema.Types.ObjectId, default: null },
    relatedEntityId: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: Date,
  },
  { timestamps: true }
);

notificationSchema.index({ universityId: 1, userId: 1, isRead: 1, createdAt: -1 });

export default mongoose.model(
  "Notification",
  notificationSchema
);
