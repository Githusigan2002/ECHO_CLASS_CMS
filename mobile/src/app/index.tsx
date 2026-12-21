import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthContext';
import { BrandMark } from '@/components/ui';
import { ProtectedAppGate } from '@/auth/ProtectedAppGate';
import { useInboxNotification } from '@/auth/useInboxNotification';
import { LoginScreen } from '@/screens/LoginScreen';
import { palette, spacing } from '@/theme/tokens';

export default function HomeScreen() {
  const { status, user } = useAuth();
  const inbox = useInboxNotification(status, user?.id);

  useEffect(() => {
    if (status !== 'restoring') void SplashScreen.hideAsync();
  }, [status]);

  if (status === 'restoring') {
    return (
      <View style={styles.loading}>
        <BrandMark />
        <ActivityIndicator color={palette.primary} size="large" />
        <Text style={styles.loadingText}>Restoring your secure session…</Text>
      </View>
    );
  }

  return status === 'signedIn'
    ? <ProtectedAppGate openInbox={inbox.openInbox} dismissInbox={inbox.dismissInbox} />
    : <LoginScreen />;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    backgroundColor: palette.background,
    padding: spacing.lg,
  },
  loadingText: { color: palette.textMuted, fontSize: 14 },
});

