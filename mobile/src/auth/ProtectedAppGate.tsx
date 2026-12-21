import * as Crypto from 'expo-crypto';
import * as ScreenCapture from 'expo-screen-capture';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthContext';
import { AppButton, BrandMark } from '@/components/ui';
import { AuthenticatedHomeScreen } from '@/screens/AuthenticatedHomeScreen';
import { clearPrivateFileCache } from '@/services/privateFileService';
import { isNativeFilePickerActive } from '@/services/nativeFilePicker';
import { palette, spacing } from '@/theme/tokens';

function useAndroidScreenProtection() {
  const required = Platform.OS === 'android';
  const [status, setStatus] = useState<'pending' | 'ready' | 'failed'>(required ? 'pending' : 'ready');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!required) return;
    // Android can take its Recents snapshot before JavaScript receives AppState.
    // Keep the window protected for the entire authenticated session.
    const key = Crypto.randomUUID();
    let active = true;
    let acquired = false;
    const release = () => { void ScreenCapture.allowScreenCaptureAsync(key).catch(() => undefined); };

    void ScreenCapture.preventScreenCaptureAsync(key).then(() => {
      acquired = true;
      if (active) setStatus('ready');
      else release();
    }).catch(() => {
      if (active) setStatus('failed');
    });

    return () => {
      active = false;
      if (acquired) release();
    };
  }, [required, attempt]);

  const retry = () => {
    setStatus('pending');
    setAttempt(value => value + 1);
  };
  return { status, retry };
}

// Re-read the session before showing protected content after a background trip.
// Ordinary background trips discard the screen. A native document picker keeps
// its caller mounted but hidden until session revalidation succeeds.
export function ProtectedAppGate({ openInbox, dismissInbox }: { openInbox?: boolean; dismissInbox?: () => void }) {
  const { refreshProfile } = useAuth();
  const screenProtection = useAndroidScreenProtection();
  const [locked, setLocked] = useState(AppState.currentState !== 'active');
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [error, setError] = useState<string | null>(null);
  const [epoch, setEpoch] = useState(0);
  const [retainScreen, setRetainScreen] = useState(false);
  const pickerResume = useRef(false);
  const sequence = useRef(0);

  const revalidate = useCallback(async () => {
    const request = ++sequence.current;
    setLocked(true); setError(null);
    try {
      await refreshProfile();
      if (request !== sequence.current) return;
      if (!pickerResume.current) setEpoch(value => value + 1);
      pickerResume.current = false;
      setRetainScreen(false);
      setLocked(false);
    } catch {
      if (request === sequence.current) setError('Your session could not be checked. Reconnect and try again.');
    }
  }, [refreshProfile]);

  useEffect(() => {
    const invalidatePending = () => { sequence.current++; };
    const listener = AppState.addEventListener('change', state => {
      if (state !== 'active') {
        invalidatePending();
        pickerResume.current = pickerResume.current || isNativeFilePickerActive();
        setRetainScreen(pickerResume.current);
        setForeground(false); setLocked(true); setError(null);
        clearPrivateFileCache({ preserveActivePreview: true });
      } else {
        setForeground(true);
        void revalidate();
      }
    });
    return () => { invalidatePending(); listener.remove(); };
  }, [revalidate]);

  const captureReady = screenProtection.status === 'ready';
  const showCaptureStatus = foreground && !captureReady;
  const covered = !foreground || locked || !captureReady;
  return <View style={styles.root}>
    <View style={[styles.root, covered && styles.hidden]} pointerEvents={covered ? 'none' : 'auto'} accessibilityElementsHidden={covered} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}>
      {captureReady && (!covered || retainScreen) && <AuthenticatedHomeScreen key={epoch} openInbox={openInbox} dismissInbox={dismissInbox} />}
    </View>
    {covered && <View style={styles.cover} accessibilityRole="alert">
      <BrandMark compact />
      <Text style={styles.title}>{!foreground ? 'ECHO CLASS is protected' : showCaptureStatus ? 'Protecting your screen' : 'Checking your session'}</Text>
      {showCaptureStatus ? (
        screenProtection.status === 'failed' ? (
          <><Text style={styles.message}>Screen protection could not be enabled.</Text><AppButton label="Retry screen protection" onPress={screenProtection.retry} /></>
        ) : <Text style={styles.message}>Protected information will appear after screen protection is active.</Text>
      ) : error ? <><Text style={styles.message}>{error}</Text><AppButton label="Retry session check" onPress={() => void revalidate()} /></> :
        <Text style={styles.message}>Protected information will appear after your session is confirmed.</Text>}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  hidden: { opacity: 0 },
  cover: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: palette.background, padding: spacing.lg, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  title: { color: palette.text, fontSize: 20, fontWeight: '700', textAlign: 'center' },
  message: { color: palette.textMuted, fontSize: 14, lineHeight: 21, textAlign: 'center' },
});
