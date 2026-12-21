import mongoose, { Schema } from "mongoose";

const academicClassSchema = new Schema(
    {
        universityId: {
            type: Schema.Types.ObjectId,
            ref: "University",
            required: true,
        },
        batchId: {
            type: Schema.Types.ObjectId,
            ref: "Batch",
            required: true,
        },
        name: { type: String, required: true }, // A, B, Weekend etc.
        semester: Number,
    },
    { timestamps: true }
);

academicClassSchema.index({ universityId: 1, batchId: 1, name: 1 }, { unique: true });

export default mongoose.model("AcademicClass", academicClassSchema);
