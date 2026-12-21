import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { ApiError, configureApiClient } from '@/api/client';
import { clearPendingAuthenticatorSetup } from '@/auth/pendingAuthenticatorSetup';
import { AuthUser, authService, clearStoredToken, getStoredToken } from '@/services/authService';
import { clearPrivateFileCache } from '@/services/privateFileService';
import { pushService } from '@/services/pushService';

type AuthStatus = 'restoring' | 'signedOut' | 'signedIn';

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  restorationMessage: string | null;
  signIn(identifier: string, password: string): Promise<'session' | 'challenge'>;
  complete2FA(code: string): Promise<void>;
  cancel2FA(): void;
  signOut(): Promise<void>;
  signOutLocally(): Promise<void>;
  changePassword(currentPassword: string, newPassword: string): Promise<void>;
  refreshProfile(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [status, setStatus] = useState<AuthStatus>('restoring');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [restorationMessage, setRestorationMessage] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<string | null>(null);

  const invalidateSession = useCallback((requestToken: string | null) => {
    void getStoredToken().then((currentToken) => {
      if (!requestToken || currentToken !== requestToken) return;
      void clearStoredToken();
      clearPrivateFileCache();
      clearPendingAuthenticatorSetup();
      setUser(null);
      setChallenge(null);
      setStatus('signedOut');
      setRestorationMessage('Your session expired. Please sign in again.');
    });
  }, []);

  useEffect(() => {
    configureApiClient({ tokenProvider: getStoredToken, unauthorizedHandler: invalidateSession });
    clearPrivateFileCache();
    clearPendingAuthenticatorSetup();
    let active = true;
    authService
      .restoreSession()
      .then((restoredUser) => {
        if (!active) return;
        setUser(restoredUser);
        setStatus(restoredUser ? 'signedIn' : 'signedOut');
      })
      .catch((error: unknown) => {
        if (!active) return;
        setRestorationMessage(error instanceof ApiError && error.code === 'NETWORK_ERROR'
          ? 'Cannot check your saved session while offline. Reconnect and reopen the app.'
          : 'Your saved session could not be restored. Please sign in again.');
        setStatus('signedOut');
      });
    return () => {
      active = false;
    };
  }, [invalidateSession]);

  const refreshProfile = useCallback(async () => {
    const currentToken = await getStoredToken();
    const refreshed = await authService.refreshProfile();
    if (currentToken && currentToken === await getStoredToken()) setUser(refreshed);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      restorationMessage,
      async signIn(identifier, password) {
        clearPendingAuthenticatorSetup();
        const result = await authService.login(identifier, password);
        if (result.kind === 'challenge') {
          setChallenge(result.tempToken);
          return 'challenge';
        }
        setChallenge(null);
        clearPrivateFileCache();
        clearPendingAuthenticatorSetup();
        setUser(result.user);
        setRestorationMessage(null);
        setStatus('signedIn');
        return 'session';
      },
      async complete2FA(code) {
        if (!challenge) throw new ApiError('Sign in again to request a new code challenge.', 'UNAUTHORIZED');
        const nextUser = await authService.complete2FA(challenge, code);
        setChallenge(null);
        clearPrivateFileCache();
        clearPendingAuthenticatorSetup();
        setUser(nextUser);
        setRestorationMessage(null);
        setStatus('signedIn');
      },
      cancel2FA() { setChallenge(null); },
      async signOut() {
        try { await pushService.disable(); } catch { /* Server logout revokes the session even if device removal is unavailable. */ }
        await authService.logout();
        clearPrivateFileCache();
        clearPendingAuthenticatorSetup();
        setChallenge(null);
        setUser(null);
        setRestorationMessage(null);
        setStatus('signedOut');
      },
      async signOutLocally() {
        await clearStoredToken();
        clearPrivateFileCache();
        clearPendingAuthenticatorSetup();
        setChallenge(null);
        setUser(null);
        setRestorationMessage('This device was signed out. Server session revocation could not be confirmed.');
        setStatus('signedOut');
      },
      async changePassword(currentPassword, newPassword) {
        try { await pushService.disable(); } catch { /* Password change revokes the session. */ }
        await authService.changePassword(currentPassword, newPassword);
        clearPrivateFileCache();
        clearPendingAuthenticatorSetup();
        setChallenge(null);
        setUser(null);
        setStatus('signedOut');
        setRestorationMessage('Password changed. All sessions were revoked. Sign in again.');
      },
      refreshProfile,
    }),
    [challenge, restorationMessage, status, user, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

