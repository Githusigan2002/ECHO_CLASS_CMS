import mongoose, { Schema } from "mongoose";

const attendanceSchema = new Schema(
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
        lecturerId: {
            type: Schema.Types.ObjectId,
            ref: "Lecturer",
            required: true,
        },
        date: Date,
        status: {
            type: String,
            enum: ["present", "absent", "late", "excused"],
        },
        remarks: String,
    },
    { timestamps: true }
);

attendanceSchema.index({ universityId: 1, studentId: 1, subjectId: 1, date: 1 }, { unique: true });
attendanceSchema.index({ universityId: 1, lecturerId: 1, date: -1 });

export default mongoose.model("Attendance", attendanceSchema);
