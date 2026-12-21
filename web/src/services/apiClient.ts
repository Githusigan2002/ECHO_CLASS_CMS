import axios, { AxiosError } from 'axios';

export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');
export const SESSION_KEY = 'echo_user_session';
export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

export interface ApiFailure { success: false; message: string; fields?: Record<string, string> }

export const apiClient = axios.create({ baseURL: API_BASE_URL, timeout: 15000 });

apiClient.interceptors.request.use((config) => {
  const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
  if (raw) {
    try {
      const token = (JSON.parse(raw) as { token?: string }).token;
      if (token) config.headers.Authorization = `Bearer ${token}`;
    } catch {
      // Corrupted session data — clear both storages to force re-login
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiFailure & { maintenance?: boolean }>) => {
    // Late responses from a signed-out or replaced session must not clear a
    // new account or override intentional navigation to the login screen.
    const sentAuthorization = error.config?.headers?.Authorization;
    if (sentAuthorization) {
      let currentToken: string | undefined;
      try { currentToken = JSON.parse(localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY) || 'null')?.token; } catch { /* Normal request handling clears corrupt storage. */ }
      if (sentAuthorization !== `Bearer ${currentToken || ''}`) return Promise.reject(error);
    }
    if (error.response?.status === 401) {
      // Clear both storages so stale tokens in either location don't block re-login
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      if (!window.location.pathname.startsWith('/login')) window.location.assign('/login?session=expired');
    }

    // 503 with maintenance flag → redirect non-super_admin users to the maintenance page
    if (error.response?.status === 503 && error.response.data?.maintenance === true) {
      const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
      let role: string | null = null;
      try { role = raw ? (JSON.parse(raw) as { role?: string }).role ?? null : null; } catch { /* ignore */ }
      if (role !== 'super_admin' && !window.location.pathname.startsWith('/maintenance')) {
        window.location.assign('/maintenance');
      }
    }

    return Promise.reject(error);
  },
);

export function apiErrorMessage(error: unknown): string {
  if (axios.isAxiosError<ApiFailure>(error)) {
    if (!error.response) return 'Server is currently offline or unreachable. Please try again shortly.';
    return error.response.data?.message || 'The request could not be completed.';
  }
  return error instanceof Error ? error.message : 'The request could not be completed.';
}

export function apiFieldErrors(error: unknown): Record<string, string> {
  return axios.isAxiosError<ApiFailure>(error) ? error.response?.data?.fields || {} : {};
}
