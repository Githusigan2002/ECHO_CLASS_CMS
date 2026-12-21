import { useEffect, useState } from 'react';
import * as Notifications from 'expo-notifications';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui';
import { pushService } from '@/services/pushService';
import { palette, radius, spacing } from '@/theme/tokens';

export function PushSettings() {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(!pushService.available());

  useEffect(() => {
    let active = true;
    if (!pushService.available()) return;
    void pushService.status().then(value => { if (active) setEnabled(value.enabled); })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Could not check push status.'); })
      .finally(() => { if (active) setLoaded(true); });
    const listener = Notifications.addPushTokenListener(() => {
      if (active && enabled) void pushService.renew().catch(() => { if (active) setError('Push token changed. Refresh your registration when connected.'); });
    });
    return () => { active = false; listener.remove(); };
  }, [enabled]);

  const change = async () => {
    if (busy) return;
    setBusy(true); setError(null);
    try { if (enabled) { await pushService.disable(); setEnabled(false); } else { await pushService.enable(); setEnabled(true); } }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Push preference was not confirmed.'); }
    finally { setBusy(false); }
  };

  return <View style={styles.card}>
    <Text style={styles.title}>Device notifications</Text>
    <Text style={styles.muted}>Optional generic alerts only. Open the signed-in inbox for details. Device permission and an owned native build are required.</Text>
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {!pushService.available() ? <Text style={styles.muted}>Native push is unavailable until this build has an owned EAS project and device credentials.</Text> : <AppButton label={enabled ? 'Turn off on this device' : 'Turn on on this device'} variant={enabled ? 'secondary' : 'primary'} onPress={() => void change()} loading={busy} disabled={!loaded} />}
    {loaded && pushService.available() && <Text style={styles.muted}>This device: {enabled ? 'registered' : 'off'}</Text>}
  </View>;
}

const styles = StyleSheet.create({ card: { marginTop: spacing.lg, padding: spacing.md, borderWidth: 1, borderColor: palette.border, borderRadius: radius.md, backgroundColor: palette.surface, gap: spacing.sm }, title: { color: palette.text, fontSize: 16, fontWeight: '700' }, muted: { color: palette.textMuted, fontSize: 13, lineHeight: 19 }, error: { color: palette.error, fontSize: 13, lineHeight: 19 } });
