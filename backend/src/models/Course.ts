import mongoose, { Schema } from "mongoose";

const courseSchema = new Schema(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: "University",
      required: true,
    },
    departmentId: {
      type: Schema.Types.ObjectId,
      ref: "Department",
      required: true,
    },
    name: { type: String, required: true },
    code: { type: String, required: true },
    durationYears: Number,
  },
  { timestamps: true }
);

courseSchema.index({ universityId: 1, code: 1 }, { unique: true });
courseSchema.index({ universityId: 1, departmentId: 1, name: 1 }, { unique: true });

export default mongoose.model("Course", courseSchema);
