import mongoose, { Schema } from 'mongoose';

const studentSchema = new Schema(
  {
    universityId: { type: Schema.Types.ObjectId, ref: 'University', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', required: true },
    classId: { type: Schema.Types.ObjectId, ref: 'AcademicClass', required: true },
    studentId: { type: String, required: true, trim: true, uppercase: true },
    registrationNo: { type: String, trim: true, uppercase: true, set: (value: unknown) => value == null || (typeof value === 'string' && !value.trim()) ? undefined : value },
    enrollmentDate: Date,
    guardianName: String,
    guardianPhone: String,
    placementHistory: { type: [{
      _id: false,
      previousClassId: { type: Schema.Types.ObjectId, ref: 'AcademicClass' },
      classId: { type: Schema.Types.ObjectId, ref: 'AcademicClass' },
      previousStatus: String,
      status: String,
      observedAt: { type: Date, required: true },
      actorUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
      reason: { type: String, maxlength: 500, required: true },
    }], default: undefined },
    status: { type: String, enum: ['active', 'inactive', 'graduated'], default: 'active' },
  },
  // Existing database index replacement requires reviewed M01 deployment work.
  // Fixture owners explicitly create indexes; ordinary startup must not apply M01.
  { timestamps: true, autoIndex: false },
);

studentSchema.index({ userId: 1 }, { unique: true });
studentSchema.index({ universityId: 1, studentId: 1 }, { unique: true });
studentSchema.index({ universityId: 1, registrationNo: 1 }, {
  name: 'student_registration_populated_unique', unique: true,
  partialFilterExpression: { registrationNo: { $type: 'string', $gt: '' } },
});
studentSchema.index({ universityId: 1, classId: 1, status: 1 });

export default mongoose.model('Student', studentSchema);
