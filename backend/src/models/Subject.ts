import mongoose, { Schema } from "mongoose";

const subjectSchema = new Schema(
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
        code: { type: String, required: true },
        name: { type: String, required: true },
        semester: Number,
        credits: Number,
    },
    { timestamps: true }
);

subjectSchema.index({ universityId: 1, code: 1 }, { unique: true });

export default mongoose.model("Subject", subjectSchema);
