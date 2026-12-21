import mongoose, { Schema } from "mongoose";
import { courseworkVersion } from './courseworkFields.js';

const assignmentSchema = new Schema(
    {
        universityId: {
            type: Schema.Types.ObjectId,
            ref: "University",
            required: true,
        },
        subjectId: {
            type: Schema.Types.ObjectId,
            ref: "Subject",
            required: true,
        },
        classId: {
            type: Schema.Types.ObjectId,
            ref: "AcademicClass",
            required: true,
        },
        lecturerId: {
            type: Schema.Types.ObjectId,
            ref: "Lecturer",
            required: true,
        },
        title: { type: String, required: true },
        description: String,
        dueDate: Date,
        totalMarks: { type: Number, required: true, min: 0 },
        status: { type: String, enum: ['draft', 'published', 'closed'], default: 'draft' },
        version: courseworkVersion, publishedAt: Date, closedAt: Date,
    },
    { timestamps: true }
);

assignmentSchema.index({ universityId: 1, classId: 1, subjectId: 1, dueDate: -1 });
assignmentSchema.index({ universityId: 1, lecturerId: 1, status: 1 });

export default mongoose.model("Assignment", assignmentSchema);
