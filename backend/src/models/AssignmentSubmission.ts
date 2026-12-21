import mongoose, { Schema } from "mongoose";
import { assessmentFields } from './courseworkFields.js';

const assignmentSubmissionSchema = new Schema(
    {
        universityId: {
            type: Schema.Types.ObjectId,
            ref: "University",
            required: true,
        },
        assignmentId: {
            type: Schema.Types.ObjectId,
            ref: "Assignment",
            required: true,
        },
        studentId: {
            type: Schema.Types.ObjectId,
            ref: "Student",
            required: true,
        },
        fileUrl: String,
        fileIds: { type: [{ type: Schema.Types.ObjectId, ref: 'PrivateFile' }], default: undefined },
        submittedAt: Date,
        marks: Number,
        feedback: String,
        status: { type: String, enum: ['submitted', 'late', 'graded'], default: 'submitted' },
        ...assessmentFields,
    },
    { timestamps: true }
);

assignmentSubmissionSchema.index({ universityId: 1, assignmentId: 1, studentId: 1 }, { unique: true });
assignmentSubmissionSchema.index({ universityId: 1, assignmentId: 1, status: 1, _id: 1 }, { name: 'phase6_assignment_assessment_queue' });

export default mongoose.model(
    "AssignmentSubmission",
    assignmentSubmissionSchema
);
