import mongoose, { Schema } from "mongoose";

const timetableSchema = new Schema(
    {
        universityId: {
            type: Schema.Types.ObjectId,
            ref: "University",
            required: true,
        },
        classId: {
            type: Schema.Types.ObjectId,
            ref: "AcademicClass",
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
        day: String,
        startTime: String,
        endTime: String,
        room: String,
        allocationId: { type: Schema.Types.ObjectId, ref: 'TeachingAllocation' },
        validFrom: String,
        validUntil: String,
        timeZone: String,
        isActive: { type: Boolean, default: true },
        version: { type: Number, default: 0 },
        retiredAt: Date,
        retireReason: { type: String, maxlength: 500 },
    },
    { timestamps: true, autoIndex: false }
);

timetableSchema.index({ universityId: 1, classId: 1, day: 1, startTime: 1 }, { name: 'legacy_timetable_slot_unique', unique: true, partialFilterExpression: { allocationId: null } });
timetableSchema.index({ universityId: 1, classId: 1, isActive: 1, validFrom: 1 }, { name: 'phase4_timetable_active_range' });
timetableSchema.index({ universityId: 1, lecturerId: 1, day: 1, startTime: 1 });

export default mongoose.model("Timetable", timetableSchema);
