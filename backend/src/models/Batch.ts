import mongoose, { Schema } from "mongoose";

const batchSchema = new Schema(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: "University",
      required: true,
    },
    courseId: {
      type: Schema.Types.ObjectId,
      ref: "Course",
      required: true,
    },
    name: { type: String, required: true }, // e.g. 2026 Intake
    academicYear: String,
  },
  { timestamps: true }
);

batchSchema.index({ universityId: 1, courseId: 1, name: 1 }, { unique: true });

export default mongoose.model("Batch", batchSchema);
