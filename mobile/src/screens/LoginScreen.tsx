import { useEffect, useState } from 'react';
import {
  AppState,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthContext';
import { AppButton, BrandMark, FormField } from '@/components/ui';
import { authService } from '@/services/authService';
import { palette, radius, spacing } from '@/theme/tokens';

type Mode = 'login' | 'challenge' | 'email' | 'otp' | 'reset' | 'success';

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
}

export function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { signIn, complete2FA, cancel2FA, restorationMessage } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [challengeCode, setChallengeCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(restorationMessage);

  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') return;
      setPassword(''); setOtp(''); setChallengeCode(''); setResetToken('');
      setNewPassword(''); setConfirmPassword('');
      // Keep the server's five-minute challenge in memory while the owner reads
      // a code in an authenticator. Entered codes/passwords are still cleared.
      if (mode !== 'challenge') { cancel2FA(); setMode('login'); }
    });
    return () => listener.remove();
  }, [cancel2FA, mode]);

  const run = async (action: () => Promise<void>) => {
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      await action();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  };

  const submitLogin = () => {
    if (!identifier.trim() || !password) {
      setError('Enter your email or username and password.');
      return;
    }
    void run(async () => { if (await signIn(identifier, password) === 'challenge') { setPassword(''); setMode('challenge'); } });
  };

  const submitChallenge = () => {
    if (!challengeCode.trim()) { setError('Enter your authenticator or recovery code.'); return; }
    void run(() => complete2FA(challengeCode));
  };

  const submitEmail = () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Enter a valid academic email address.');
      return;
    }
    void run(async () => {
      await authService.forgotPassword(email);
      setMode('otp');
    });
  };

  const submitOtp = () => {
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit verification code.');
      return;
    }
    void run(async () => {
      const response = await authService.verifyOtp(email, otp);
      if (!response.resetToken) throw new ApiError('The server did not return a reset token.', 'SERVER_ERROR');
      setResetToken(response.resetToken);
      setMode('reset');
    });
  };

  const submitReset = () => {
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }
    void run(async () => {
      await authService.resetPassword(email, resetToken, newPassword);
      setPassword('');
      setMode('success');
    });
  };

  const goToLogin = () => {
    setMode('login');
    setError(null);
    setOtp('');
    setNewPassword('');
    setConfirmPassword('');
  };

  const titles: Record<Mode, [string, string]> = {
    login: ['Welcome back', 'Sign in with your university account'],
    challenge: ['Two-factor verification', 'Enter the code from your authenticator or a recovery code'],
    email: ['Reset password', 'We will send a verification code to your academic email'],
    otp: ['Check your email', `Enter the 6-digit code sent to ${email}`],
    reset: ['Create a new password', 'Use at least 8 characters'],
    success: ['Password updated', 'You can now sign in with your new password'],
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        style={styles.scroll}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top, spacing.lg), paddingBottom: Math.max(insets.bottom, spacing.lg) },
        ]}>
        <BrandMark />
        <View style={styles.card}>
          <Text style={styles.title}>{titles[mode][0]}</Text>
          <Text style={styles.subtitle}>{titles[mode][1]}</Text>

          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={error ? styles.errorText : styles.emptyError}>
            {error ?? ''}
          </Text>

          {mode === 'login' && (
            <View style={styles.form}>
              <FormField
                label="Email or username"
                value={identifier}
                onChangeText={setIdentifier}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="username"
                returnKeyType="next"
              />
              <FormField
                label="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={submitLogin}
              />
              <Pressable accessibilityRole="button" accessibilityLabel="Forgot password" onPress={() => { setEmail(identifier.includes('@') ? identifier : ''); setMode('email'); setError(null); }} hitSlop={8} style={styles.linkTarget}>
                <Text style={styles.link}>Forgot password?</Text>
              </Pressable>
              <AppButton label="Sign in" onPress={submitLogin} loading={loading} />
              <Text style={styles.roleNote}>Mobile access is available to Lecturer and Student accounts.</Text>
            </View>
          )}

          {mode === 'challenge' && (
            <View style={styles.form}>
              <FormField label="Authenticator or recovery code" value={challengeCode} onChangeText={setChallengeCode} autoCapitalize="none" autoCorrect={false} returnKeyType="done" onSubmitEditing={submitChallenge} />
              <AppButton label="Verify and sign in" onPress={submitChallenge} loading={loading} />
              <AppButton label="Start sign in again" onPress={() => { cancel2FA(); setChallengeCode(''); setMode('login'); setError(null); }} variant="secondary" />
            </View>
          )}

          {mode === 'email' && (
            <View style={styles.form}>
              <FormField label="Academic email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
              <AppButton label="Send verification code" onPress={submitEmail} loading={loading} />
              <AppButton label="Back to sign in" onPress={goToLogin} variant="secondary" />
            </View>
          )}

          {mode === 'otp' && (
            <View style={styles.form}>
              <FormField label="Verification code" value={otp} onChangeText={(value) => setOtp(value.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" maxLength={6} />
              <AppButton label="Verify code" onPress={submitOtp} loading={loading} />
              <AppButton label="Use a different email" onPress={() => setMode('email')} variant="secondary" />
            </View>
          )}

          {mode === 'reset' && (
            <View style={styles.form}>
              <FormField label="New password" value={newPassword} onChangeText={setNewPassword} secureTextEntry textContentType="newPassword" />
              <FormField label="Confirm password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry textContentType="newPassword" />
              <AppButton label="Update password" onPress={submitReset} loading={loading} />
            </View>
          )}

          {mode === 'success' && (
            <View style={styles.form}>
              <View style={styles.successIcon}><Text style={styles.successText}>✓</Text></View>
              <AppButton label="Return to sign in" onPress={goToLogin} />
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.background },
  linkTarget: { minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start' },
  scroll: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: spacing.lg, gap: spacing.xl },
  card: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  title: { color: palette.text, fontSize: 25, fontWeight: '800' },
  subtitle: { color: palette.textMuted, fontSize: 14, lineHeight: 20, marginBottom: spacing.md },
  form: { gap: spacing.md },
  link: { color: palette.primary, fontSize: 14, fontWeight: '700', textAlign: 'right' },
  roleNote: { color: palette.textMuted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  emptyError: { position: 'absolute' },
  errorText: { backgroundColor: '#FEF2F2', borderRadius: radius.md, padding: 12, marginBottom: spacing.sm, color: palette.error, fontSize: 13, lineHeight: 18 },
  successIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#DCFCE7', alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  successText: { color: palette.success, fontSize: 32, fontWeight: '800' },
});

