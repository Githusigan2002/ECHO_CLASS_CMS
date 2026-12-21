import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

import { USER_ROLES, UserRole } from '../models/User.js';
import { isValidObjectId } from 'mongoose';

function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET must be configured.');
  return secret;
}

export interface TokenPayload {
  id: string;
  role: UserRole;
  universityId: string | null;
  sessionVersion?: number;
}

export function generateToken(payload: TokenPayload): string {
  return jwt.sign({ ...payload, sessionVersion: payload.sessionVersion ?? 0 }, jwtSecret(), {
    expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as jwt.SignOptions['expiresIn'],
  });
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const payload = jwt.verify(token, jwtSecret(), { algorithms: ['HS256'] }) as TokenPayload;
    if (!payload || typeof payload.id !== 'string' || !isValidObjectId(payload.id) || !USER_ROLES.includes(payload.role) || !Number.isSafeInteger(payload.sessionVersion) || payload.sessionVersion! < 0) return null;
    return payload;
  } catch {
    return null;
  }
}

export function generateOTP(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function generateResetToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashResetValue(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export interface Temp2FATokenPayload {
  userId: string;
  type: '2fa_login';
  sessionVersion: number;
  nonce: string;
}

export function generate2FATempToken(userId: string, sessionVersion = 0): string {
  return jwt.sign({ userId, type: '2fa_login', sessionVersion, nonce: crypto.randomBytes(32).toString('hex') } as Temp2FATokenPayload, jwtSecret(), {
    expiresIn: '5m',
  });
}

export function verify2FATempToken(token: string): Temp2FATokenPayload | null {
  try {
    const payload = jwt.verify(token, jwtSecret(), { algorithms: ['HS256'] }) as Temp2FATokenPayload;
    if (payload?.type === '2fa_login' && isValidObjectId(payload.userId) && Number.isSafeInteger(payload.sessionVersion) && payload.sessionVersion >= 0 && /^[a-f0-9]{64}$/.test(payload.nonce)) return payload;
    return null;
  } catch {
    return null;
  }
}

export function generateRecoveryCodes(count = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const part1 = crypto.randomBytes(2).toString('hex').toUpperCase();
    const part2 = crypto.randomBytes(2).toString('hex').toUpperCase();
    codes.push(`${part1}-${part2}`);
  }
  return codes;
}

export function hashRecoveryCode(code: string): string {
  const cleaned = code.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return crypto.createHash('sha256').update(cleaned).digest('hex');
}
