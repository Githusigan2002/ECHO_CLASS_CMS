import mongoose, { Schema } from "mongoose";
import { assessmentFields } from './courseworkFields.js';

const gradeSchema = new Schema(
    {
        universityId: {
            type: Schema.Types.ObjectId,
            ref: "University",
            required: true,
        },
        studentId: {
            type: Schema.Types.ObjectId,
            ref: "Student",
            required: true,
        },
        subjectId: {
            type: Schema.Types.ObjectId,
            ref: "Subject",
            required: true,
        },
        marks: Number,
        grade: String,
        feedback: String,
        status: { type: String, enum: ['draft', 'published'], default: 'draft' },
        ...assessmentFields,
    },
    { timestamps: true }
);

gradeSchema.index({ universityId: 1, studentId: 1, subjectId: 1 }, { unique: true });

export default mongoose.model("Grade", gradeSchema);
