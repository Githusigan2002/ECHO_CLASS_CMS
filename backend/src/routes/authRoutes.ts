import { Router } from 'express';

import { changePassword, forgotPassword, getMe, login, logout, resetPassword, verifyOTP } from '../controllers/authController.js';
import {
  login2FA,
  get2FAStatus,
  setup2FA,
  enable2FA,
  disable2FA,
  regenerateRecoveryCodes,
} from '../controllers/twoFactorController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authRateLimit } from '../middleware/authRateLimit.js';

const router = Router();

router.post('/login', authRateLimit(20, 60_000), login);
router.post('/login-2fa', authRateLimit(20, 5 * 60_000), login2FA);
router.post('/forgot-password', authRateLimit(5, 15 * 60_000), forgotPassword);
router.post('/verify-otp', authRateLimit(10, 15 * 60_000), verifyOTP);
router.post('/reset-password', authRateLimit(10, 15 * 60_000), resetPassword);
router.get('/me', protect, getMe);
router.post('/logout', protect, authRateLimit(10, 60_000), logout);
router.patch('/change-password', protect, authRateLimit(10, 60_000), changePassword);

router.get('/2fa/status', protect, get2FAStatus);
router.post('/2fa/setup', protect, authRateLimit(10, 60_000), setup2FA);
router.post('/2fa/enable', protect, authRateLimit(10, 60_000), enable2FA);
router.post('/2fa/disable', protect, authRateLimit(10, 60_000), disable2FA);
router.post('/2fa/regenerate-recovery-codes', protect, authRateLimit(10, 60_000), regenerateRecoveryCodes);

export default router;

