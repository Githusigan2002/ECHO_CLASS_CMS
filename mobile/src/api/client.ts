import Constants from 'expo-constants';
import { fetch as expoFetch } from 'expo/fetch';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

function getExpoDevelopmentOrigin(): string | null {
  const bundleUrl = Constants.manifest2?.launchAsset.url;
  if (bundleUrl) {
    const bundleOrigin = /^https?:\/\/[^/]+/i.exec(bundleUrl)?.[0];
    if (bundleOrigin) return bundleOrigin;
  }

  const hostUri = Constants.expoConfig?.hostUri;
  if (!hostUri) return null;
  try {
    return new URL(`http://${hostUri}`).origin;
  } catch {
    return null;
  }
}

function resolveApiBaseUrl(): string {
  if (!__DEV__ && (!configuredUrl || !/^https:\/\//i.test(configuredUrl))) {
    throw new Error('Release builds require an explicit HTTPS API URL.');
  }
  if (configuredUrl) return configuredUrl;
  const developmentOrigin = __DEV__ ? getExpoDevelopmentOrigin() : null;
  if (developmentOrigin) return `${developmentOrigin}/api`;
  if (Platform.OS === 'android') return 'http://10.0.2.2:5000/api';
  return 'http://localhost:5000/api';
}

export const API_BASE_URL = resolveApiBaseUrl().replace(/\/$/, '');
const REQUEST_TIMEOUT_MS = 15000;

export type ApiErrorCode =
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'MAINTENANCE'
  | 'VALIDATION_ERROR'
  | 'SERVER_ERROR'
  | 'UNSUPPORTED_ROLE'
  | 'UNKNOWN';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly code: ApiErrorCode,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
  authenticated?: boolean;
  timeoutMs?: number;
};

let getAccessToken: () => Promise<string | null> = async () => null;
let onUnauthorized: (token: string | null) => void = () => undefined;

export function configureApiClient(options: {
  tokenProvider: () => Promise<string | null>;
  unauthorizedHandler: (token: string | null) => void;
}) {
  getAccessToken = options.tokenProvider;
  onUnauthorized = options.unauthorizedHandler;
}

function normalizeError(status: number, data: unknown, retryAfter?: string | null): ApiError {
  const message =
    typeof data === 'object' && data !== null && 'message' in data && typeof data.message === 'string'
      ? data.message
      : 'Something went wrong. Please try again.';

  if (status === 401) return new ApiError(message, 'UNAUTHORIZED', status);
  if (status === 403) return new ApiError(message, 'FORBIDDEN', status);
  if (status === 409) return new ApiError(message, 'CONFLICT', status);
  if (status === 429) {
    const seconds = retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter) : null;
    const wait = seconds !== null && Number.isSafeInteger(seconds) && seconds > 0 && seconds <= 3600 ? ` Try again in ${seconds} seconds.` : ' Wait before trying again.';
    return new ApiError(`${message}${wait}`, 'RATE_LIMITED', status);
  }
  if (status === 503) return new ApiError(message, 'MAINTENANCE', status);
  if (status >= 400 && status < 500) return new ApiError(message, 'VALIDATION_ERROR', status);
  if (status >= 500) return new ApiError(message, 'SERVER_ERROR', status);
  return new ApiError(message, 'UNKNOWN', status);
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? REQUEST_TIMEOUT_MS);
  const headers = new Headers(options.headers);
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  if (options.body !== undefined && !isFormData) headers.set('Content-Type', 'application/json');
  try {
    const requestToken = options.authenticated ? await getAccessToken() : null;
    if (options.authenticated && !requestToken) throw new ApiError('Sign in again to continue.', 'UNAUTHORIZED');
    if (requestToken) headers.set('Authorization', `Bearer ${requestToken}`);
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      body:
        options.body === undefined
          ? undefined
          : isFormData
            ? (options.body as FormData)
            : JSON.stringify(options.body),
      signal: controller.signal,
    });
    const text = await response.text();
    let data: unknown = null;
    try { data = text ? JSON.parse(text) : null; }
    catch { throw new ApiError('The server returned an invalid response.', 'SERVER_ERROR', response.status); }

    if (!response.ok) {
      const error = normalizeError(response.status, data, response.headers.get('Retry-After'));
      if (response.status === 401 && requestToken) onUnauthorized(requestToken);
      throw error;
    }
    if (requestToken && requestToken !== await getAccessToken()) throw new ApiError('Your session changed during this request. Refresh the current screen.', 'UNAUTHORIZED');
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (controller.signal.aborted || (error instanceof Error && error.name === 'AbortError')) {
      throw new ApiError('The server took too long to respond. Please try again.', 'TIMEOUT');
    }
    const target = __DEV__ ? ` (${API_BASE_URL})` : '';
    throw new ApiError(`Unable to reach ECHO CLASS${target}. Make sure the backend is running.`, 'NETWORK_ERROR');
  } finally {
    clearTimeout(timeout);
  }
}

// Private-file bytes use Expo's native Blob transport. JSON/FormData serialization must not touch them.
export async function apiRawRequest<T>(path: string, options: { method?: 'GET' | 'PUT'; file?: File; signal?: AbortSignal; timeoutMs?: number } = {}): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, options.timeoutMs ?? 30000);
  const abort = () => controller.abort();
  options.signal?.addEventListener('abort', abort, { once: true });
  if (options.signal?.aborted) controller.abort();
  try {
    const token = await getAccessToken();
    if (!token) throw new ApiError('Sign in before accessing a private file.', 'UNAUTHORIZED');
    if (controller.signal.aborted) throw new ApiError('Transfer cancelled.', 'UNKNOWN');
    const response = await expoFetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers: { Authorization: `Bearer ${token}`, ...(options.file ? { 'Content-Type': 'application/octet-stream' } : {}) },
      ...(options.file ? { body: options.file } : {}),
      signal: controller.signal,
    });
    if (!response.ok) {
      let data: unknown = null;
      try { data = JSON.parse(await response.text()); } catch { /* Fall back to a generic error. */ }
      if (response.status === 401) onUnauthorized(token);
      throw normalizeError(response.status, data, response.headers.get('Retry-After'));
    }
    let body: unknown;
    try { body = options.method === 'PUT' ? JSON.parse(await response.text()) : await response.bytes(); }
    catch { throw new ApiError('The private-file response was invalid. Check the file state before retrying.', 'SERVER_ERROR'); }
    if (token !== await getAccessToken()) throw new ApiError('Your session changed during the file transfer.', 'UNAUTHORIZED');
    return body as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (options.signal?.aborted) throw new ApiError('Transfer cancelled.', 'UNKNOWN');
    if (timedOut) throw new ApiError('The file transfer timed out. Check its server state before retrying.', 'TIMEOUT');
    throw new ApiError('Unable to reach ECHO CLASS for the file transfer.', 'NETWORK_ERROR');
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', abort);
  }
}
