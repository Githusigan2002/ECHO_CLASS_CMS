import mongoose, { Schema } from "mongoose";

const universitySchema = new Schema(
  {
    name: { type: String, required: true },
    code: { type: String, required: true, unique: true },
    email: { type: String, required: true },
    phone: String,
    address: String,
    country: String,
    city: String,
    website: String,
    teachingPolicyVersion: { type: Number, enum: [4] },
    academicTimeZone: String,
    attendanceWindowHours: { type: Number, min: 1, max: 168 },
    teachingEnabledAt: Date,
    subscriptionPlan: { type: String, enum: ['starter', 'professional', 'enterprise'], default: 'starter' },
    maxStudents: { type: Number, min: 1, default: 1000 },
    status: {
      type: String,
      enum: ["pending", "active", "inactive", "suspended"],
      default: "pending",
    },
  },
  { timestamps: true }
);

universitySchema.index({ email: 1 }, { unique: true });

export default mongoose.model("University", universitySchema);
