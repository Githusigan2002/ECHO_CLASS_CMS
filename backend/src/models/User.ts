import bcrypt from 'bcryptjs';
import mongoose, { Document, Schema } from 'mongoose';

export const USER_ROLES = ['super_admin', 'university_admin', 'lecturer', 'student'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface IUser extends Document {
  universityId?: mongoose.Types.ObjectId | null;
  firstName: string;
  lastName: string;
  name?: string;
  username?: string;
  email: string;
  password: string;
  role: UserRole;
  phone?: string;
  address?: string;
  avatar?: string;
  status: 'active' | 'inactive';
  lastLoginAt?: Date;
  twoFactorEnabled?: boolean;
  twoFactorSecret?: string;
  twoFactorRecoveryCodes?: string[];
  twoFactorTempSecret?: string;
  twoFactorTempSecretExpires?: Date;
  twoFactorFailedAttempts?: number;
  twoFactorLockedUntil?: Date;
  resetOtp?: string;
  resetOtpExpires?: Date;
  resetToken?: string;
  resetTokenExpires?: Date;
  sessionVersion?: number;
  twoFactorChallengeHash?: string;
  twoFactorLastUsedStep?: number;
  comparePassword(candidate: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>(
  {
    universityId: { type: Schema.Types.ObjectId, ref: 'University', default: null, index: true },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    name: { type: String, trim: true },
    username: { type: String, trim: true, lowercase: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    password: { type: String, required: true, minlength: 8, select: false },
    role: { type: String, enum: USER_ROLES, required: true, index: true },
    phone: { type: String, trim: true },
    address: { type: String, trim: true },
    avatar: String,
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
    lastLoginAt: Date,
    twoFactorEnabled: { type: Boolean, default: false },
    twoFactorSecret: { type: String, select: false },
    twoFactorRecoveryCodes: { type: [String], select: false, default: [] },
    twoFactorTempSecret: { type: String, select: false },
    twoFactorTempSecretExpires: { type: Date, select: false },
    twoFactorFailedAttempts: { type: Number, default: 0, select: false },
    twoFactorLockedUntil: { type: Date, select: false },
    resetOtp: { type: String, select: false },
    resetOtpExpires: { type: Date, select: false },
    resetToken: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
    sessionVersion: { type: Number, default: 0, min: 0, select: false },
    twoFactorChallengeHash: { type: String, select: false },
    twoFactorLastUsedStep: { type: Number, select: false },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } },
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ username: 1 }, { unique: true, sparse: true });
userSchema.index({ universityId: 1, role: 1, status: 1 });

// select:false does not hide secrets on newly created/saved documents.
userSchema.set('toJSON', { virtuals: true, transform: (_document, value) => {
  const result = value as unknown as Record<string, unknown>;
  for (const key of ['password', 'resetOtp', 'resetOtpExpires', 'resetToken', 'resetTokenExpires', 'twoFactorSecret', 'twoFactorTempSecret', 'twoFactorTempSecretExpires', 'twoFactorRecoveryCodes', 'twoFactorFailedAttempts', 'twoFactorLockedUntil', 'sessionVersion', 'twoFactorChallengeHash', 'twoFactorLastUsedStep']) delete result[key];
  return value;
} });

userSchema.pre('validate', function validateTenant() {
  this.name = `${this.firstName || ''} ${this.lastName || ''}`.trim();
  if (this.role === 'super_admin') this.universityId = null;
  if (this.role !== 'super_admin' && !this.universityId) {
    throw new Error('universityId is required for university users.');
  }
});

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  if (!/^\$2[aby]\$/.test(this.password)) this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = function comparePassword(candidate: string) {
  return bcrypt.compare(candidate, this.password);
};

export const User = mongoose.model<IUser>('User', userSchema);
export default User;
