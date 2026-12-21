import { Request, Response } from 'express';
import { hasUsableIdentity } from '../services/identityEligibility.js';
import { generateSecret, generateURI, verifySync } from 'otplib';
import qrcode from 'qrcode';
import mongoose from 'mongoose';

import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import User from '../models/User.js';
import University from '../models/University.js';
import {
  generateToken,
  verify2FATempToken,
  generateRecoveryCodes,
  hashRecoveryCode,
  hashResetValue,
} from '../utils/auth.js';
import { sessionVersionFilter } from '../services/sessions.js';
import { recordAudit } from '../services/audit.js';
import { AccessDenied } from '../middleware/accessControl.js';

async function saveSecurityChange(req: AuthenticatedRequest, filter: Record<string, unknown>, update: Record<string, unknown>, action: string) {
  const session = await mongoose.startSession();
  try { await session.withTransaction(async () => {
    const user = await User.findOneAndUpdate({ _id: req.user!.id, status: 'active', ...filter, ...sessionVersionFilter(req.user!.sessionVersion ?? 0) }, update, { session, returnDocument: 'after' });
    if (!user) throw new AccessDenied('Your security settings changed. Refresh your account and try again.');
    await recordAudit(req, { scope: user.role === 'super_admin' ? 'platform' : 'tenant', universityId: user.universityId ?? null, action, resourceType: 'user', resourceId: user._id }, session);
  }); } finally { await session.endSession(); }
}

function verifyTOTPCode(token: string, secret: string): boolean {
  try {
    const result = verifySync({ token, secret, epochTolerance: 30 });
    return Boolean(result?.valid);
  } catch {
    return false;
  }
}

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
  twoFactorEnabled?: boolean;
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
    twoFactorEnabled: Boolean(user.twoFactorEnabled),
  };
}

/**
 * POST /api/auth/login-2fa
 * Verifies the 6-digit TOTP code (or single-use recovery code) using the temporary 2FA token.
 * Rate limited to 5 attempts with a 5-minute lockout.
 */
export async function login2FA(req: Request, res: Response): Promise<void> {
  try {
    const { tempToken, code } = req.body as { tempToken?: string; code?: string };

    if (!tempToken?.trim() || !code?.trim()) {
      res.status(400).json({ success: false, message: 'Temporary token and authentication code are required.' });
      return;
    }

    const payload = verify2FATempToken(tempToken);
    if (!payload || !payload.userId) {
      res.status(401).json({
        success: false,
        message: 'The two-factor authentication session has expired. Please sign in again.',
      });
      return;
    }

    const user = await User.findById(payload.userId).select(
      '+twoFactorSecret +twoFactorRecoveryCodes +twoFactorFailedAttempts +twoFactorLockedUntil +sessionVersion +twoFactorChallengeHash +twoFactorLastUsedStep',
    );

    if (!user || !hasUsableIdentity(user) || user.status !== 'active' || payload.sessionVersion !== (user.sessionVersion ?? 0) || user.twoFactorChallengeHash !== hashResetValue(tempToken)) {
      res.status(401).json({ success: false, message: 'Invalid or inactive account.' });
      return;
    }

    if (!user.twoFactorEnabled || !user.twoFactorSecret) {
      res.status(400).json({ success: false, message: 'Two-Factor Authentication is not configured for this account.' });
      return;
    }

    if (user.role !== 'super_admin') {
      const university = user.universityId
        ? await University.findById(user.universityId).select('status').lean()
        : null;
      if (!university || university.status !== 'active') {
        res.status(403).json({ success: false, message: 'Your university account is not active.' });
        return;
      }
    }

    // Rate limiting & lockout check
    if (user.twoFactorLockedUntil && user.twoFactorLockedUntil > new Date()) {
      const remainingSeconds = Math.ceil((user.twoFactorLockedUntil.getTime() - Date.now()) / 1000);
      res.status(429).json({
        success: false,
        message: `Too many failed attempts. Account temporarily locked for security. Try again in ${remainingSeconds} seconds.`,
      });
      return;
    }

    const cleanedCode = code.trim().replace(/\s+/g, '');
    let isValid = false;
    let usedRecoveryCode = false;
    let verifiedStep: number | undefined;

    // 1. Try TOTP 6-digit verification
    if (/^\d{6}$/.test(cleanedCode)) {
      try {
        const result = verifySync({ token: cleanedCode, secret: user.twoFactorSecret, epochTolerance: 30 });
        if (result.valid && 'timeStep' in result && result.timeStep > (user.twoFactorLastUsedStep ?? -1)) { isValid = true; verifiedStep = result.timeStep; }
      } catch { /* Invalid codes fail closed. */ }
    }

    // 2. If not valid TOTP, try Recovery Code verification
    if (!isValid && user.twoFactorRecoveryCodes && user.twoFactorRecoveryCodes.length > 0) {
      const hashedAttempt = hashRecoveryCode(cleanedCode);
      const codeIndex = user.twoFactorRecoveryCodes.indexOf(hashedAttempt);

      if (codeIndex !== -1) {
        isValid = true;
        usedRecoveryCode = true;
      }
    }

    if (!isValid) {
      const failed = await User.findOneAndUpdate({ _id: user._id, twoFactorChallengeHash: hashResetValue(tempToken), ...sessionVersionFilter(payload.sessionVersion) }, { $inc: { twoFactorFailedAttempts: 1 } }, { returnDocument: 'after' }).select('+twoFactorFailedAttempts');
      const currentAttempts = failed?.twoFactorFailedAttempts ?? 5;

      if (currentAttempts >= 5) {
        await User.updateOne({ _id: user._id, twoFactorChallengeHash: hashResetValue(tempToken), twoFactorFailedAttempts: { $gte: 5 }, ...sessionVersionFilter(payload.sessionVersion) }, { $set: { twoFactorLockedUntil: new Date(Date.now() + 5 * 60 * 1000), twoFactorFailedAttempts: 0 } });
        res.status(429).json({
          success: false,
          message: 'Too many incorrect attempts. Two-factor authentication locked for 5 minutes.',
        });
        return;
      }

      const remainingAttempts = 5 - currentAttempts;
      res.status(400).json({
        success: false,
        message: `Invalid code. ${remainingAttempts} attempt${remainingAttempts === 1 ? '' : 's'} remaining before lockout.`,
      });
      return;
    }

    // Successful authentication: clear failure counters & issue full JWT
    const verified = await User.findOneAndUpdate({
      _id: user._id, status: 'active', twoFactorEnabled: true,
      twoFactorSecret: user.twoFactorSecret, twoFactorChallengeHash: hashResetValue(tempToken),
      $and: [sessionVersionFilter(payload.sessionVersion),
        { $or: [{ twoFactorLockedUntil: null }, { twoFactorLockedUntil: { $lte: new Date() } }] },
        { $or: [{ twoFactorFailedAttempts: { $lt: 5 } }, { twoFactorFailedAttempts: { $exists: false } }] },
        ...(usedRecoveryCode ? [{ twoFactorRecoveryCodes: hashRecoveryCode(cleanedCode) }] : [{ $or: [{ twoFactorLastUsedStep: { $lt: verifiedStep } }, { twoFactorLastUsedStep: { $exists: false } }] }]),
      ],
    }, {
      $set: { lastLoginAt: new Date(), twoFactorFailedAttempts: 0, ...(verifiedStep === undefined ? {} : { twoFactorLastUsedStep: verifiedStep }) },
      $unset: { twoFactorLockedUntil: 1, twoFactorChallengeHash: 1 },
      ...(usedRecoveryCode ? { $pull: { twoFactorRecoveryCodes: hashRecoveryCode(cleanedCode) } } : {}),
    }, { returnDocument: 'after' }).select('+sessionVersion');
    if (!verified) { res.status(401).json({ success: false, message: 'This challenge or code has already been used or revoked. Please sign in again.' }); return; }

    const token = generateToken({
      id: user._id.toString(),
      role: user.role,
      universityId: user.universityId?.toString() ?? null,
      sessionVersion: verified.sessionVersion ?? 0,
    });

    res.json({
      success: true,
      message: usedRecoveryCode
        ? 'Login successful with recovery code. Remember to regenerate your recovery codes if you are running low.'
        : 'Two-Factor verification successful.',
      user: { ...publicUser(user), token },
    });
  } catch (err) {
    console.error('[login2FA]', err);
    res.status(500).json({ success: false, message: 'An unexpected error occurred during 2FA verification.' });
  }
}

/**
 * GET /api/auth/2fa/status
 * Returns whether 2FA is currently active for the authenticated user.
 */
export async function get2FAStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const user = await User.findById(req.user?.id).select('+twoFactorEnabled +twoFactorRecoveryCodes').lean();
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    res.json({
      success: true,
      data: {
        twoFactorEnabled: Boolean(user.twoFactorEnabled),
        remainingRecoveryCodes: user.twoFactorRecoveryCodes?.length || 0,
      },
    });
  } catch (err) {
    console.error('[get2FAStatus]', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve 2FA status.' });
  }
}

/**
 * POST /api/auth/2fa/setup
 * Generates a new TOTP secret and QR code for Google/Microsoft Authenticator.
 * Stores the secret in `twoFactorTempSecret` with a 10-minute expiry until confirmed.
 */
export async function setup2FA(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const user = await User.findById(req.user?.id);
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    if (user.twoFactorEnabled) {
      res.status(400).json({ success: false, message: 'Two-Factor Authentication is already enabled.' });
      return;
    }

    const secret = generateSecret();
    const otpauthUrl = generateURI({
      secret,
      issuer: 'ECHO CLASS',
      label: user.email,
    });
    const qrCodeDataUrl = await qrcode.toDataURL(otpauthUrl, {
      width: 240,
      margin: 2,
      color: {
        dark: '#1e2035',
        light: '#ffffff',
      },
    });

    const updated = await User.findOneAndUpdate({ _id: user._id, status: 'active', $and: [sessionVersionFilter(req.user!.sessionVersion ?? 0), { $or: [{ twoFactorEnabled: false }, { twoFactorEnabled: { $exists: false } }] }] }, { $set: { twoFactorTempSecret: secret, twoFactorTempSecretExpires: new Date(Date.now() + 10 * 60 * 1000) } });
    if (!updated) throw new AccessDenied('Your account changed. Please sign in again.');

    res.json({
      success: true,
      data: {
        secret,
        qrCode: qrCodeDataUrl,
        otpauthUrl,
      },
    });
  } catch (err) {
    console.error('[setup2FA]', err);
    res.status(500).json({ success: false, message: 'Failed to initialize Two-Factor setup.' });
  }
}

/**
 * POST /api/auth/2fa/enable
 * Validates the first 6-digit TOTP code against the temporary secret.
 * If valid, activates 2FA, generates single-use hashed recovery codes, and returns them to the user.
 */
export async function enable2FA(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const { code } = req.body as { code?: string };
    if (!code?.trim()) {
      res.status(400).json({ success: false, message: 'Please enter the 6-digit code from your authenticator app.' });
      return;
    }

    const user = await User.findById(req.user?.id).select('+twoFactorTempSecret +twoFactorTempSecretExpires');
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    if (user.twoFactorEnabled) {
      res.status(400).json({ success: false, message: 'Two-Factor Authentication is already enabled.' });
      return;
    }

    if (!user.twoFactorTempSecret || !user.twoFactorTempSecretExpires || user.twoFactorTempSecretExpires < new Date()) {
      res.status(400).json({
        success: false,
        message: 'Two-Factor setup session has expired. Please restart the setup process.',
      });
      return;
    }

    const cleanedCode = code.trim().replace(/\s+/g, '');
    const isValid = verifyTOTPCode(cleanedCode, user.twoFactorTempSecret);

    if (!isValid) {
      res.status(400).json({ success: false, message: 'Invalid 6-digit code. Please verify your clock and try again.' });
      return;
    }

    // Generate single-use recovery codes
    const plainRecoveryCodes = generateRecoveryCodes(8);
    const hashedRecoveryCodes = plainRecoveryCodes.map((c) => hashRecoveryCode(c));

    await saveSecurityChange(req, { $and: [{ $or: [{ twoFactorEnabled: false }, { twoFactorEnabled: { $exists: false } }] }], twoFactorTempSecret: user.twoFactorTempSecret, twoFactorTempSecretExpires: { $gt: new Date() } }, {
      $set: { twoFactorSecret: user.twoFactorTempSecret, twoFactorEnabled: true, twoFactorRecoveryCodes: hashedRecoveryCodes, twoFactorFailedAttempts: 0 },
      $unset: { twoFactorTempSecret: 1, twoFactorTempSecretExpires: 1, twoFactorLockedUntil: 1, twoFactorChallengeHash: 1, twoFactorLastUsedStep: 1 },
    }, '2fa.enabled');

    res.json({
      success: true,
      message: 'Two-Factor Authentication has been successfully enabled for your account.',
      data: {
        twoFactorEnabled: true,
        recoveryCodes: plainRecoveryCodes,
      },
    });
  } catch (err) {
    console.error('[enable2FA]', err);
    res.status(500).json({ success: false, message: 'Failed to activate Two-Factor Authentication.' });
  }
}

/**
 * POST /api/auth/2fa/disable
 * Disables 2FA. Requires either current account password or a valid 6-digit TOTP code.
 */
export async function disable2FA(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const { password, code } = req.body as { password?: string; code?: string };

    if (!password?.trim() && !code?.trim()) {
      res.status(400).json({
        success: false,
        message: 'Please provide either your account password or current 6-digit authenticator code to disable 2FA.',
      });
      return;
    }

    const user = await User.findById(req.user?.id).select('+password +twoFactorSecret +twoFactorEnabled +twoFactorLastUsedStep');
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    if (!user.twoFactorEnabled) {
      res.status(400).json({ success: false, message: 'Two-Factor Authentication is already disabled.' });
      return;
    }

    let verified = false;
    let usedStep: number | undefined;

    if (password) {
      verified = await user.comparePassword(password);
      if (!verified) {
        res.status(400).json({ success: false, message: 'Incorrect account password.' });
        return;
      }
    } else if (code && user.twoFactorSecret) {
      const cleanedCode = code.trim().replace(/\s+/g, '');
      try {
        const result = verifySync({ token: cleanedCode, secret: user.twoFactorSecret, epochTolerance: 30 });
        if (result.valid && 'timeStep' in result && result.timeStep > (user.twoFactorLastUsedStep ?? -1)) { verified = true; usedStep = result.timeStep; }
      } catch { /* Invalid/replayed codes fail closed. */ }
      if (!verified) {
        res.status(400).json({ success: false, message: 'Invalid authenticator code.' });
        return;
      }
    }

    await saveSecurityChange(req, { twoFactorEnabled: true, ...(password ? { password: user.password } : { twoFactorSecret: user.twoFactorSecret, $and: [{ $or: [{ twoFactorLastUsedStep: { $lt: usedStep } }, { twoFactorLastUsedStep: { $exists: false } }] }] }) }, {
      $set: { twoFactorEnabled: false, twoFactorRecoveryCodes: [], twoFactorFailedAttempts: 0 },
      $unset: { twoFactorSecret: 1, twoFactorTempSecret: 1, twoFactorTempSecretExpires: 1, twoFactorLockedUntil: 1, twoFactorChallengeHash: 1, twoFactorLastUsedStep: 1 },
    }, '2fa.disabled');

    res.json({
      success: true,
      message: 'Two-Factor Authentication has been disabled.',
      data: { twoFactorEnabled: false },
    });
  } catch (err) {
    console.error('[disable2FA]', err);
    res.status(500).json({ success: false, message: 'Failed to disable Two-Factor Authentication.' });
  }
}

/**
 * POST /api/auth/2fa/regenerate-recovery-codes
 * Generates a fresh set of single-use recovery codes. Requires account password.
 */
export async function regenerateRecoveryCodes(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const { password } = req.body as { password?: string };
    if (!password?.trim()) {
      res.status(400).json({ success: false, message: 'Account password is required to generate new recovery codes.' });
      return;
    }

    const user = await User.findById(req.user?.id).select('+password +twoFactorEnabled');
    if (!user || !(await user.comparePassword(password))) {
      res.status(400).json({ success: false, message: 'Incorrect account password.' });
      return;
    }

    if (!user.twoFactorEnabled) {
      res.status(400).json({ success: false, message: 'Two-Factor Authentication is not enabled.' });
      return;
    }

    const plainRecoveryCodes = generateRecoveryCodes(8);
    await saveSecurityChange(req, { password: user.password, twoFactorEnabled: true }, { $set: { twoFactorRecoveryCodes: plainRecoveryCodes.map(hashRecoveryCode) }, $unset: { twoFactorChallengeHash: 1 } }, '2fa.recovery_regenerated');

    res.json({
      success: true,
      message: 'New recovery codes generated. Please save them in a secure place.',
      data: { recoveryCodes: plainRecoveryCodes },
    });
  } catch (err) {
    console.error('[regenerateRecoveryCodes]', err);
    res.status(500).json({ success: false, message: 'Failed to generate recovery codes.' });
  }
}
