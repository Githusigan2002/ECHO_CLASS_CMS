import mongoose, { Schema } from "mongoose";

const departmentSchema = new Schema(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: "University",
      required: true,
    },
    facultyId: {
      type: Schema.Types.ObjectId,
      ref: "Faculty",
      required: true,
    },
    name: { type: String, required: true },
    code: { type: String, required: true },
  },
  { timestamps: true }
);

departmentSchema.index({ universityId: 1, code: 1 }, { unique: true });
departmentSchema.index({ universityId: 1, facultyId: 1, name: 1 }, { unique: true });

export default mongoose.model("Department", departmentSchema);
