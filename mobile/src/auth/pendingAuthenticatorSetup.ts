import type { TwoFactorSetup } from '@/services/authService';

let pending: { accountId: string; setup: TwoFactorSetup; expiresAt: number } | null = null;
let expiry: ReturnType<typeof setTimeout> | undefined;

export function clearPendingAuthenticatorSetup(): void {
  pending = null;
  if (expiry !== undefined) clearTimeout(expiry);
  expiry = undefined;
}

export function rememberAuthenticatorSetup(accountId: string, setup: TwoFactorSetup): void {
  clearPendingAuthenticatorSetup();
  pending = { accountId, setup, expiresAt: Date.now() + 10 * 60 * 1000 };
  expiry = setTimeout(clearPendingAuthenticatorSetup, 10 * 60 * 1000);
}

// Memory only. A fresh profile/status check must precede displaying this value.
export function pendingAuthenticatorSetup(accountId: string | undefined): TwoFactorSetup | null {
  if (!accountId || !pending || pending.accountId !== accountId || pending.expiresAt <= Date.now()) {
    clearPendingAuthenticatorSetup();
    return null;
  }
  return pending.setup;
}

export function pendingAuthenticatorSetupExpiry(accountId: string | undefined): number | null {
  return pendingAuthenticatorSetup(accountId) ? pending!.expiresAt : null;
}
