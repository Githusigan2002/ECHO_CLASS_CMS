import { apiClient, clearSession, SESSION_KEY } from './apiClient';

export type UserRole = 'super_admin' | 'university_admin' | 'lecturer' | 'student';

export interface UserSession {
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  username?: string;
  role: UserRole;
  universityId: string | null;
  token: string;
  twoFactorEnabled?: boolean;
  capabilities?: { caseHandler: boolean };
}

export interface LoginResponse {
  success: boolean;
  message: string;
  require2FA?: boolean;
  tempToken?: string;
  user?: UserSession;
}

export interface GenericResponse {
  success: boolean;
  message: string;
  resetToken?: string;
  data?: unknown;
}

export interface TwoFactorSetupResponse {
  success: boolean;
  data: {
    secret: string;
    qrCode: string;
    otpauthUrl: string;
  };
}

export interface TwoFactorEnableResponse {
  success: boolean;
  message: string;
  data: {
    twoFactorEnabled: boolean;
    recoveryCodes: string[];
  };
}

export interface TwoFactorStatusResponse {
  success: boolean;
  data: {
    twoFactorEnabled: boolean;
    remainingRecoveryCodes: number;
  };
}

export interface TwoFactorRecoveryCodesResponse {
  success: boolean;
  message: string;
  data: {
    recoveryCodes: string[];
  };
}

function storeSession(user: UserSession, rememberMe: boolean): void {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
  (rememberMe ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(user));
}

export function getSession(): UserSession | null {
  const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const session = JSON.parse(raw) as UserSession;
    if (!session || !Object.hasOwn(roleHome, session.role) || typeof session.token !== 'string' || !session.token || typeof session.id !== 'string') {
      clearSession();
      return null;
    }
    return session;
  } catch {
    clearSession();
    return null;
  }
}

export const roleHome: Record<UserRole, string> = {
  super_admin: '/super-admin/dashboard',
  university_admin: '/admin/dashboard',
  lecturer: '/lecturer/dashboard',
  student: '/student/dashboard',
};

export const authService = {
  async login(identifier: string, password: string, rememberMe = false): Promise<LoginResponse> {
    const { data } = await apiClient.post<LoginResponse>('/auth/login', {
      identifier: identifier.trim(),
      password,
    });
    if (data.user) storeSession(data.user, rememberMe);
    return data;
  },

  async login2FA(tempToken: string, code: string, rememberMe = false): Promise<LoginResponse> {
    const { data } = await apiClient.post<LoginResponse>('/auth/login-2fa', {
      tempToken,
      code: code.trim(),
    });
    if (data.user) storeSession(data.user, rememberMe);
    return data;
  },

  async currentUser() {
    const expected = getSession();
    if (!expected) throw new Error('Please sign in to verify your account.');
    const { data } = await apiClient.get('/auth/me');
    const current = getSession();
    if (!current || current.token !== expected.token) throw new Error('Your sign-in changed while verifying this account.');
    if (!data.user || !Object.hasOwn(roleHome, data.user.role) || data.user.id !== current.id) {
      clearSession();
      throw new Error('Your account identity could not be verified. Please sign in again.');
    }
    const rememberMe = Boolean(localStorage.getItem(SESSION_KEY));
    storeSession({ ...current, ...data.user, token: current.token, capabilities: data.capabilities }, rememberMe);
    return data;
  },

  requestPasswordReset: async (email: string) =>
    (await apiClient.post<GenericResponse>('/auth/forgot-password', { email })).data,

  verifyOTP: async (email: string, otpCode: string) =>
    (await apiClient.post<GenericResponse>('/auth/verify-otp', { email, otpCode })).data,

  resetPassword: async (email: string, resetToken: string, newPassword: string) =>
    (await apiClient.post<GenericResponse>('/auth/reset-password', { email, resetToken, newPassword })).data,

  changePassword: async (currentPassword: string, newPassword: string) => {
    const { data } = await apiClient.patch<GenericResponse>('/auth/change-password', { currentPassword, newPassword });
    clearSession();
    window.location.assign('/login?password=changed');
    return data;
  },

  get2FAStatus: async () =>
    (await apiClient.get<TwoFactorStatusResponse>('/auth/2fa/status')).data,

  setup2FA: async () =>
    (await apiClient.post<TwoFactorSetupResponse>('/auth/2fa/setup')).data,

  enable2FA: async (code: string) =>
    (await apiClient.post<TwoFactorEnableResponse>('/auth/2fa/enable', { code })).data,

  disable2FA: async (payload: { password?: string; code?: string }) =>
    (await apiClient.post<GenericResponse>('/auth/2fa/disable', payload)).data,

  regenerateRecoveryCodes: async (password: string) =>
    (await apiClient.post<TwoFactorRecoveryCodesResponse>('/auth/2fa/regenerate-recovery-codes', { password })).data,

  async logout() {
    if (getSession()) await apiClient.post('/auth/logout');
    clearSession();
  },
};
