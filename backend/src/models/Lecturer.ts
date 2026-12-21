import mongoose, { Schema } from 'mongoose';

const lecturerSchema = new Schema(
  {
    universityId: { type: Schema.Types.ObjectId, ref: 'University', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    lecturerId: { type: String, required: true, trim: true, uppercase: true },
    title: String,
    designation: String,
    qualifications: String,
    office: String,
    specialization: String,
    joiningDate: Date,
    status: { type: String, enum: ['active', 'inactive', 'on_leave', 'retired'], default: 'active' },
  },
  { timestamps: true },
);

lecturerSchema.index({ userId: 1 }, { unique: true });
lecturerSchema.index({ universityId: 1, lecturerId: 1 }, { unique: true });
lecturerSchema.index({ universityId: 1, departmentId: 1, status: 1 });

export default mongoose.model('Lecturer', lecturerSchema);
