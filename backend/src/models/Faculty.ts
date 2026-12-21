import mongoose, { Schema } from "mongoose";

const facultySchema = new Schema(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: "University",
      required: true,
    },
    name: { type: String, required: true },
    code: { type: String, required: true },
  },
  { timestamps: true }
);

facultySchema.index({ universityId: 1, code: 1 }, { unique: true });
facultySchema.index({ universityId: 1, name: 1 }, { unique: true });

export default mongoose.model("Faculty", facultySchema);
