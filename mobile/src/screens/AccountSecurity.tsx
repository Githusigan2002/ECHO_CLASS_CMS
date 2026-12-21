import { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthContext';
import { clearPendingAuthenticatorSetup, pendingAuthenticatorSetup, pendingAuthenticatorSetupExpiry, rememberAuthenticatorSetup } from '@/auth/pendingAuthenticatorSetup';
import { AppButton, FormField } from '@/components/ui';
import { authService, TwoFactorSetup, TwoFactorStatus } from '@/services/authService';
import { palette, spacing } from '@/theme/tokens';

function message(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Security action failed. Please try again.';
}

export function AccountSecurity() {
  const { changePassword, user } = useAuth();
  const [status, setStatus] = useState<TwoFactorStatus | null>(null);
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [codes, setCodes] = useState<string[]>([]);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void authService.twoFactorStatus().then(value => {
      if (!active) return;
      setStatus(value);
      if (value.twoFactorEnabled) { clearPendingAuthenticatorSetup(); setSetup(null); }
      else setSetup(pendingAuthenticatorSetup(user?.id));
    }).catch(caught => { if (active) setError(message(caught)); });
    const listener = AppState.addEventListener('change', state => {
      if (state !== 'active') { setSetup(null); setCodes([]); setCode(''); setPassword(''); setCurrentPassword(''); setNewPassword(''); }
    });
    return () => { active = false; listener.remove(); };
  }, [user?.id]);

  useEffect(() => {
    if (!setup) return;
    const expiresAt = pendingAuthenticatorSetupExpiry(user?.id) ?? Date.now();
    const timer = setTimeout(() => {
      clearPendingAuthenticatorSetup(); setSetup(null); setCode('');
      setNotice('Authenticator setup expired. Start setup again.');
    }, Math.max(0, expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [setup, user?.id]);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError(null); setNotice(null);
    try { await action(); } catch (caught) { setError(message(caught)); }
    finally { setBusy(false); }
  }

  return (
    <View style={styles.section}>
      <Text style={styles.title}>Account security</Text>
      {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {notice && <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text>}
      <Text style={styles.text}>Two-factor authentication: {status ? status.twoFactorEnabled ? 'On' : 'Off' : 'Checking…'}</Text>
      {status?.twoFactorEnabled && <Text style={styles.text}>Recovery codes remaining: {status.remainingRecoveryCodes}</Text>}
      {!status?.twoFactorEnabled && status && !setup && <AppButton label="Set up authenticator" disabled={busy} onPress={() => { void run(async () => {
        if (!user?.id) throw new ApiError('Sign in again before changing security settings.', 'UNAUTHORIZED');
        const next = await authService.setup2FA();
        rememberAuthenticatorSetup(user.id, next); setSetup(next);
        setNotice('Add the key below to your authenticator app, then enter its six-digit code.');
      }); }} />}
      {setup && (
        <View style={styles.section}>
          <Text style={styles.text}>Authenticator setup key (shown only here):</Text>
          <Text selectable style={styles.secret}>{setup.secret}</Text>
          <Text style={styles.text}>On this phone, copy the key into your authenticator app, then return to Profile to finish setup within 10 minutes. The pending key stays only in memory and is cleared on sign-out or app restart.</Text>
          <FormField label="Authenticator code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
          <AppButton label="Enable two-factor authentication" disabled={busy || !/^\d{6}$/.test(code)} onPress={() => { void run(async () => { setCodes(await authService.enable2FA(code)); clearPendingAuthenticatorSetup(); setSetup(null); setCode(''); setStatus(await authService.twoFactorStatus()); }); }} />
          <AppButton label="Cancel setup" variant="secondary" disabled={busy} onPress={() => { clearPendingAuthenticatorSetup(); setSetup(null); setCode(''); }} />
        </View>
      )}
      {status?.twoFactorEnabled && (
        <View style={styles.section}>
          <FormField label="Account password for security changes" value={password} onChangeText={setPassword} secureTextEntry />
          <AppButton label="Generate new recovery codes" disabled={busy || !password} onPress={() => { void run(async () => { setCodes(await authService.regenerateRecoveryCodes(password)); setPassword(''); setStatus(await authService.twoFactorStatus()); }); }} />
          <AppButton label="Disable two-factor authentication" variant="secondary" disabled={busy || !password} onPress={() => { void run(async () => { await authService.disable2FA(password); setPassword(''); setCodes([]); setStatus(await authService.twoFactorStatus()); }); }} />
        </View>
      )}
      {codes.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.text}>Save these one-time recovery codes somewhere private. They disappear when you leave this page or background the app.</Text>
          {codes.map((value, index) => <Text selectable style={styles.secret} key={index}>{value}</Text>)}
          <AppButton label="I saved the codes" variant="secondary" onPress={() => setCodes([])} />
        </View>
      )}
      <Text style={styles.title}>Change password</Text>
      <FormField label="Current password" value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry />
      <FormField label="New password" value={newPassword} onChangeText={setNewPassword} secureTextEntry />
      <AppButton label="Change password and sign out" disabled={busy || !currentPassword || newPassword.length < 8} onPress={() => { void run(async () => { await changePassword(currentPassword, newPassword); setCurrentPassword(''); setNewPassword(''); }); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md, marginTop: spacing.lg },
  title: { color: palette.text, fontSize: 18, fontWeight: '700' },
  text: { color: palette.textMuted, fontSize: 13, lineHeight: 19 },
  secret: { color: palette.text, fontSize: 16, letterSpacing: 1 },
  error: { color: palette.error, fontSize: 13 },
  notice: { color: palette.success, fontSize: 13 },
});
