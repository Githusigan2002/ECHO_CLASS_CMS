import type { IUser } from '../models/User.js';

export const revokedSecrets = { resetOtp: 1, resetOtpExpires: 1, resetToken: 1, resetTokenExpires: 1, twoFactorChallengeHash: 1, twoFactorTempSecret: 1, twoFactorTempSecretExpires: 1 } as const;
export const sessionVersionFilter = (version: number) => version === 0 ? { $or: [{ sessionVersion: 0 }, { sessionVersion: { $exists: false } }] } : { sessionVersion: version };
export function revokeDocumentSessions(user: IUser) {
  user.sessionVersion = (user.sessionVersion ?? 0) + 1;
  for (const field of Object.keys(revokedSecrets)) user.set(field, undefined);
}
