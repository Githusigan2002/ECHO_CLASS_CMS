import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import Lecturer from '../models/Lecturer.js';
import Student from '../models/Student.js';
import University from '../models/University.js';
import User from '../models/User.js';
import { scopedPopulation } from '../middleware/resourceScope.js';
import { recordAudit } from '../services/audit.js';
import { revokedSecrets, sessionVersionFilter } from '../services/sessions.js';
import { canHandleCases } from '../services/caseAccess.js';
import { recoveryTransport } from '../services/recoveryEmail.js';
import { hasUsableIdentity } from '../services/identityEligibility.js';
import {
  generateOTP,
  generateResetToken,
  generateToken,
  generate2FATempToken,
  hashResetValue,
} from '../utils/auth.js';

function publicUser(user: {
  _id: unknown;
  firstName: string;
  lastName: string;
  name?: string;
  email: string;
  username?: string;
  role: string;
  universityId?: unknown;
  phone?: string;
  address?: string;
}) {
  return {
    id: String(user._id),
    firstName: user.firstName,
    lastName: user.lastName,
    name: user.name || `${user.firstName} ${user.lastName}`.trim(),
    email: user.email,
    username: user.username,
    role: user.role,
    universityId: user.universityId ? String(user.universityId) : null,
    phone: user.phone,
    address: user.address,
  };
}

export async function login(req: Request, res: Response): Promise<void> {
  try {
    const { identifier, password } = req.body as { identifier?: string; password?: string };
    if (!identifier?.trim() || !password) {
      res.status(400).json({ success: false, message: 'Email or username and password are required.' });
      return;
    }

    const normalized = identifier.trim().toLowerCase();
    const user = await User.findOne({ $or: [{ email: normalized }, { username: normalized }] }).select('+password +sessionVersion');
    if (!user || !(await user.comparePassword(password))) {
      res.status(401).json({ success: false, message: 'Invalid email/username or password.' });
      return;
    }
    if (user.status !== 'active') {
      res.status(403).json({ success: false, message: 'This account is inactive.' });
      return;
    }
    if (!hasUsableIdentity(user)) {
      res.status(403).json({ success: false, message: 'This account requires an administrator to review its identity.' });
      return;
    }
    if (user.universityId) {
      const university = await University.findById(user.universityId).select('status').lean();
      if (!university || university.status !== 'active') {
        res.status(403).json({ success: false, message: 'Your university account is not active.' });
        return;
      }
    }

    // Challenge every account with 2FA enabled before issuing a full session token.
    if (user.twoFactorEnabled) {
      const tempToken = generate2FATempToken(user._id.toString(), user.sessionVersion ?? 0);
      const updated = await User.findOneAndUpdate({ _id: user._id, password: user.password, status: 'active', ...sessionVersionFilter(user.sessionVersion ?? 0) }, { $set: { twoFactorChallengeHash: hashResetValue(tempToken) } });
      if (!updated) { res.status(401).json({ success: false, message: 'Account credentials changed. Please sign in again.' }); return; }
      res.json({
        success: true,
        require2FA: true,
        tempToken,
        message: 'Two-Factor Authentication is enabled for this account. Please enter your 6-digit code.',
      });
      return;
    }

    const updated = await User.findOneAndUpdate({ _id: user._id, password: user.password, status: 'active', ...sessionVersionFilter(user.sessionVersion ?? 0) }, { $set: { lastLoginAt: new Date() } });
    if (!updated) { res.status(401).json({ success: false, message: 'Account credentials changed. Please sign in again.' }); return; }
    const token = generateToken({
      id: user._id.toString(),
      role: user.role,
      universityId: user.universityId?.toString() ?? null,
      sessionVersion: user.sessionVersion ?? 0,
    });
    res.json({ success: true, message: 'Login successful.', user: { ...publicUser(user), token } });
  } catch (err) {
    console.error('[login]', err);
    res.status(500).json({ success: false, message: 'An unexpected error occurred during login.' });
  }
}

export async function getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const user = await User.findById(req.user?.id).lean();
    if (!user) {
      res.status(404).json({ success: false, message: 'User account not found.' });
      return;
    }

    let profile = null;
    if (user.role === 'student') profile = await Student.findOne({ userId: user._id, universityId: user.universityId }).populate(scopedPopulation(req, ['departmentId', 'courseId', 'batchId', 'classId'])).lean();
    if (user.role === 'lecturer') profile = await Lecturer.findOne({ userId: user._id, universityId: user.universityId }).populate(scopedPopulation(req, ['departmentId'])).lean();
    res.json({ success: true, user: publicUser(user), profile, capabilities: { caseHandler: await canHandleCases(req) } });
  } catch (err) {
    console.error('[getMe]', err);
    res.status(500).json({ success: false, message: 'Failed to fetch user profile.' });
  }
}

export async function forgotPassword(req: Request, res: Response): Promise<void> {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      res.status(400).json({ success: false, message: 'Enter a valid email address.' });
      return;
    }

    // Verify the configured channel for existing AND unknown addresses, preserving
    // the same public account-existence response and global outage behavior.
    const mail = recoveryTransport();
    await mail.verify();
    const user = await User.findOne({ email, status: 'active' });
    const eligible = user && hasUsableIdentity(user) && (user.role === 'super_admin' || user.universityId && await University.exists({ _id: user.universityId, status: 'active' }));
    if (eligible && user) {
      const otp = generateOTP();
      const codeHash = hashResetValue(otp);
      const queued = await User.findOneAndUpdate({ _id: user._id, status: 'active' }, { $set: { resetOtp: codeHash, resetOtpExpires: new Date(Date.now() + 10 * 60 * 1000) }, $unset: { resetToken: 1, resetTokenExpires: 1 } });
      if (queued) {
        try { await mail.send(user.email, otp); }
        catch {
          await User.updateOne({ _id: user._id, resetOtp: codeHash }, { $unset: { resetOtp: 1, resetOtpExpires: 1 } });
          console.error('[recovery-email] SMTP did not accept delivery; verification code invalidated.');
        }
      }
    }

    res.status(202).json({
      success: true,
      message: 'Recovery request received. If you do not receive a code, try again or contact your university administrator.',
    });
  } catch (err) {
    console.error('[forgotPassword] recovery channel unavailable');
    res.status(503).json({ success: false, message: 'Password recovery is temporarily unavailable. Please try again later.' });
  }
}

export async function verifyOTP(req: Request, res: Response): Promise<void> {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const otpCode = String(req.body.otpCode || '');
    const eligible = await User.findOne({ email, status: 'active' }).select('_id role universityId');
    if (!eligible || !hasUsableIdentity(eligible) || (eligible.role !== 'super_admin' && (!eligible.universityId || !(await University.exists({ _id: eligible.universityId, status: 'active' }))))) {
      res.status(400).json({ success: false, message: 'Invalid or expired verification code.' });
      return;
    }
    const resetToken = generateResetToken();
    const user = await User.findOneAndUpdate({
      _id: eligible._id,
      email,
      resetOtp: hashResetValue(otpCode),
      resetOtpExpires: { $gt: new Date() },
      status: 'active',
    }, {
      $set: { resetToken: hashResetValue(resetToken), resetTokenExpires: new Date(Date.now() + 15 * 60 * 1000) },
      $unset: { resetOtp: 1, resetOtpExpires: 1 },
    }, { returnDocument: 'after' });

    if (!user) {
      res.status(400).json({ success: false, message: 'Invalid or expired verification code.' });
      return;
    }

    res.json({ success: true, message: 'Verification successful.', resetToken });
  } catch (err) {
    console.error('[verifyOTP]', err);
    res.status(500).json({ success: false, message: 'Failed to verify code.' });
  }
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const resetToken = String(req.body.resetToken || '');
    const newPassword = String(req.body.newPassword || '');
    if (newPassword.length < 8) {
      res.status(400).json({ success: false, message: 'Password must be at least 8 characters long.' });
      return;
    }

    // Conditional update consumes the reset token once; update queries do not run
    // the document save hook, so hash the password explicitly before the write.
    const passwordHash = await bcrypt.hash(newPassword, 12);
    const session = await mongoose.startSession();
    try { await session.withTransaction(async () => {
    const user = await User.findOneAndUpdate({
      email,
      resetToken: hashResetValue(resetToken),
      resetTokenExpires: { $gt: new Date() },
      status: 'active',
    }, {
      $set: { password: passwordHash },
      $inc: { sessionVersion: 1 },
      $unset: revokedSecrets,
    }, { returnDocument: 'after', runValidators: true, session });
    if (!user || !hasUsableIdentity(user)) {
      throw new Error('INVALID_RESET');
    }
    if (user.role !== 'super_admin' && (!user.universityId || !(await University.findOne({ _id: user.universityId, status: 'active' }, null, { session }).select('_id')))) throw new Error('INVALID_RESET');
    await recordAudit({ user: { id: String(user._id), role: user.role, universityId: user.universityId ?? null } }, { scope: user.role === 'super_admin' ? 'platform' : 'tenant', universityId: user.universityId ?? null, action: 'password.reset', resourceType: 'user', resourceId: user._id }, session);
    }); } finally { await session.endSession(); }
    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    if (err instanceof Error && err.message === 'INVALID_RESET') { res.status(400).json({ success: false, message: 'The reset link is invalid or expired.' }); return; }
    console.error('[resetPassword] failed');
    res.status(500).json({ success: false, message: 'Failed to reset password.' });
  }
}

export async function changePassword(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const currentPassword = String(req.body.currentPassword || '');
    const newPassword = String(req.body.newPassword || '');
    if (newPassword.length < 8) {
      res.status(400).json({ success: false, message: 'New password must be at least 8 characters long.' });
      return;
    }
    const user = await User.findById(req.user?.id).select('+password +sessionVersion');
    if (!user || !(await user.comparePassword(currentPassword))) {
      res.status(400).json({ success: false, message: 'Current password is incorrect.' });
      return;
    }
    const passwordHash = await bcrypt.hash(newPassword, 12);
    const session = await mongoose.startSession();
    try { await session.withTransaction(async () => {
      const updated = await User.findOneAndUpdate({ _id: user._id, status: 'active', password: user.password, ...sessionVersionFilter(req.user!.sessionVersion ?? 0) }, { $set: { password: passwordHash }, $inc: { sessionVersion: 1 }, $unset: revokedSecrets }, { session, returnDocument: 'after', runValidators: true });
      if (!updated) throw new Error('Credentials changed concurrently.');
      await recordAudit(req, { scope: user.role === 'super_admin' ? 'platform' : 'tenant', universityId: user.universityId ?? null, action: 'password.changed', resourceType: 'user', resourceId: user._id }, session);
    }); } finally { await session.endSession(); }
    res.json({ success: true, message: 'Password changed. All sessions have been signed out. Please sign in again.' });
  } catch (err) {
    console.error('[changePassword] transaction failed');
    res.status(500).json({ success: false, message: 'Failed to change password.' });
  }
}

export async function logout(req: AuthenticatedRequest, res: Response): Promise<void> {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await User.updateOne({ _id: req.user!.id }, { $inc: { sessionVersion: 1 }, $unset: revokedSecrets }, { session });
      await recordAudit(req, { scope: req.user!.role === 'super_admin' ? 'platform' : 'tenant', universityId: req.user!.universityId, action: 'session.revoked', resourceType: 'user', resourceId: req.user!.id }, session);
    });
    res.json({ success: true, message: 'All sessions and pending sign-in challenges have been revoked.' });
  } finally { await session.endSession(); }
}
