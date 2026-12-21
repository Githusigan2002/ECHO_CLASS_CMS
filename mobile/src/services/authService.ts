import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

import { ApiError, apiRequest } from '@/api/client';

export type MobileUserRole = 'lecturer' | 'student';
export type BackendUserRole =
  | 'teacher'
  | 'lecturer'
  | 'student'
  | 'admin'
  | 'university_admin'
  | 'superadmin'
  | 'super_admin';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: MobileUserRole;
  backendRole: BackendUserRole;
}

interface BackendUser {
  id: string;
  name: string;
  email: string;
  role: BackendUserRole;
  token?: string;
}

interface AuthResponse {
  success: boolean;
  message: string;
  user: BackendUser;
}

interface ChallengeResponse {
  success: boolean;
  require2FA: true;
  tempToken: string;
}

export type LoginResult = { kind: 'session'; user: AuthUser } | { kind: 'challenge'; tempToken: string };

interface GenericResponse {
  success: boolean;
  message: string;
  resetToken?: string;
}

export interface TwoFactorStatus { twoFactorEnabled: boolean; remainingRecoveryCodes: number }
export interface TwoFactorSetup { secret: string; otpauthUrl: string; qrCode: string }
interface DataResponse<T> { success: boolean; data: T; message?: string }

const TOKEN_KEY = 'echo_class.access_token';
let webToken: string | null = null;

function mapUser(user: BackendUser): AuthUser {
  if (user.role !== 'teacher' && user.role !== 'lecturer' && user.role !== 'student') {
    throw new ApiError(
      'The mobile app currently supports Lecturer and Student accounts only. Please use the web application for administrator access.',
      'UNSUPPORTED_ROLE',
      403,
    );
  }
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role === 'student' ? 'student' : 'lecturer',
    backendRole: user.role,
  };
}

async function saveToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    webToken = token;
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function getStoredToken(): Promise<string | null> {
  if (Platform.OS === 'web') return webToken;
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function clearStoredToken(): Promise<void> {
  if (Platform.OS === 'web') {
    webToken = null;
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export const authService = {
  async login(identifier: string, password: string): Promise<LoginResult> {
    const response = await apiRequest<AuthResponse | ChallengeResponse>('/auth/login', {
      method: 'POST',
      body: { identifier: identifier.trim(), password },
    });
    if ('require2FA' in response && response.require2FA === true) {
      if (typeof response.tempToken !== 'string' || !response.tempToken) throw new ApiError('Invalid authentication challenge.', 'SERVER_ERROR');
      return { kind: 'challenge', tempToken: response.tempToken };
    }
    if (!('user' in response) || !response.user || !response.user.token) throw new ApiError('Invalid sign-in response.', 'SERVER_ERROR');
    const user = mapUser(response.user);
    await saveToken(response.user.token);
    return { kind: 'session', user };
  },
  async complete2FA(tempToken: string, code: string): Promise<AuthUser> {
    const response = await apiRequest<AuthResponse>('/auth/login-2fa', { method: 'POST', body: { tempToken, code: code.trim() } });
    if (!response.user?.token) throw new ApiError('Invalid authentication response.', 'SERVER_ERROR');
    const user = mapUser(response.user);
    await saveToken(response.user.token);
    return user;
  },

  async restoreSession(): Promise<AuthUser | null> {
    const token = await getStoredToken();
    if (!token) return null;
    try {
      const response = await apiRequest<AuthResponse>('/auth/me', { authenticated: true });
      return mapUser(response.user);
    } catch (error) {
      if (error instanceof ApiError && (error.code === 'UNAUTHORIZED' || error.code === 'FORBIDDEN' || error.code === 'UNSUPPORTED_ROLE') && token === await getStoredToken()) await clearStoredToken();
      throw error;
    }
  },

  async refreshProfile(): Promise<AuthUser> {
    const response = await apiRequest<AuthResponse>('/auth/me', { authenticated: true });
    return mapUser(response.user);
  },

  async logout(): Promise<void> {
    await apiRequest<GenericResponse>('/auth/logout', { method: 'POST', body: {}, authenticated: true });
    await clearStoredToken();
  },
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await apiRequest<GenericResponse>('/auth/change-password', { method: 'PATCH', authenticated: true, body: { currentPassword, newPassword } });
    await clearStoredToken();
  },
  async twoFactorStatus(): Promise<TwoFactorStatus> {
    const response = await apiRequest<DataResponse<TwoFactorStatus>>('/auth/2fa/status', { authenticated: true });
    if (typeof response.data?.twoFactorEnabled !== 'boolean') throw new ApiError('Invalid security status response.', 'SERVER_ERROR');
    return response.data;
  },
  async setup2FA(): Promise<TwoFactorSetup> {
    const response = await apiRequest<DataResponse<TwoFactorSetup>>('/auth/2fa/setup', { method: 'POST', authenticated: true, body: {} });
    if (!response.data?.secret || !response.data.otpauthUrl) throw new ApiError('Invalid authenticator setup response.', 'SERVER_ERROR');
    return response.data;
  },
  async enable2FA(code: string): Promise<string[]> {
    const response = await apiRequest<DataResponse<{ recoveryCodes: string[] }>>('/auth/2fa/enable', { method: 'POST', authenticated: true, body: { code } });
    if (!Array.isArray(response.data?.recoveryCodes)) throw new ApiError('Recovery codes were not returned. Contact your administrator.', 'SERVER_ERROR');
    return response.data.recoveryCodes;
  },
  async disable2FA(password: string): Promise<void> {
    await apiRequest<GenericResponse>('/auth/2fa/disable', { method: 'POST', authenticated: true, body: { password } });
  },
  async regenerateRecoveryCodes(password: string): Promise<string[]> {
    const response = await apiRequest<DataResponse<{ recoveryCodes: string[] }>>('/auth/2fa/regenerate-recovery-codes', { method: 'POST', authenticated: true, body: { password } });
    if (!Array.isArray(response.data?.recoveryCodes)) throw new ApiError('Recovery codes were not returned. Contact your administrator.', 'SERVER_ERROR');
    return response.data.recoveryCodes;
  },

  forgotPassword(email: string) {
    return apiRequest<GenericResponse>('/auth/forgot-password', {
      method: 'POST',
      body: { email: email.trim() },
    });
  },

  verifyOtp(email: string, otpCode: string) {
    return apiRequest<GenericResponse>('/auth/verify-otp', {
      method: 'POST',
      body: { email: email.trim(), otpCode },
    });
  },

  resetPassword(email: string, resetToken: string, newPassword: string) {
    return apiRequest<GenericResponse>('/auth/reset-password', {
      method: 'POST',
      body: { email: email.trim(), resetToken, newPassword },
    });
  },
};

