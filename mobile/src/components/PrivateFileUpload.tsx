import { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui';
import { PickedPrivateFile, PrivateFileView, UploadPurpose, privateFileService } from '@/services/privateFileService';
import { palette, radius, spacing } from '@/theme/tokens';

export function PrivateFileUpload({ purpose, taskId, recordId, resourceContext, onReady, onClear, onDirtyChange }: { purpose: UploadPurpose; taskId?: string; recordId?: string; resourceContext?: { classId: string; subjectId: string }; onReady: (file: PrivateFileView) => void; onClear?: () => void; onDirtyChange?: (dirty: boolean) => void }) {
  const [picked, setPicked] = useState<PickedPrivateFile | null>(null);
  const [intent, setIntent] = useState<PrivateFileView | null>(null);
  const [stage, setStage] = useState('Choose a PDF, text, PNG or JPEG file (maximum 10 MiB).');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const transfer = useRef<AbortController | null>(null);

  useEffect(() => () => { transfer.current?.abort(); if (picked) privateFileService.discardPicked(picked); }, [picked]);
  useEffect(() => { onDirtyChange?.(!!picked || (!!intent && intent.state === 'ready')); return () => onDirtyChange?.(false); }, [picked, intent, onDirtyChange]);

  const choose = async () => {
    setError(null);
    try {
      const next = await privateFileService.pick();
      if (!next) return;
      onClear?.();
      setPicked(next); setIntent(null); setAttempts(0);
      setStage(`${next.name} selected. The file has not been uploaded or attached.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not select a file.'); }
  };

  const upload = async (source: PickedPrivateFile, knownIntent: PrivateFileView | null) => {
    if (busy) return;
    const controller = new AbortController(); transfer.current = controller;
    setBusy(true); setError(null); setAttempts(count => count + 1);
    try {
      setStage('Checking the upload reservation...');
      const reserved = knownIntent ?? await privateFileService.intent(source, purpose, taskId, recordId, resourceContext);
      setIntent(reserved);
      if (controller.signal.aborted) return;
      const current = await privateFileService.inspect(reserved._id);
      if (controller.signal.aborted) return;
      if (current.state === 'processing') { setStage('The server is still scanning this file. Refresh its state before retrying.'); return; }
      if (current.state === 'rejected' || current.state === 'cancelled') { setStage(`Server state: ${current.state}. Choose the file again.`); return; }
      setStage(current.state === 'ready' ? 'Scan complete.' : 'Sending raw bytes and waiting for the server scan...');
      const ready = current.state === 'ready' ? current : await privateFileService.upload(source, current, controller.signal);
      if (controller.signal.aborted) return;
      setIntent(ready);
      if (ready.state === 'ready' || ready.state === 'attached') {
        setStage('Uploaded and scanned. The file is not attached until the record is saved.');
        setPicked(null);
        onReady(ready);
      } else setStage(`Server state: ${ready.state}. Refresh before using this file.`);
    } catch (cause) {
      if (!controller.signal.aborted) { setError(cause instanceof Error ? cause.message : 'Upload outcome is unconfirmed.'); setStage('Upload outcome is unconfirmed. Check the server state before retrying.'); }
    } finally { if (transfer.current === controller) transfer.current = null; setBusy(false); }
  };

  const refreshState = async () => {
    if (!intent) { if (picked) void upload(picked, null); return; }
    setBusy(true); setError(null);
    try {
      const current = await privateFileService.inspect(intent._id);
      setIntent(current);
      if (current.state === 'ready' || current.state === 'attached') { setStage('Uploaded and scanned. Save the record to attach it.'); if (picked) setPicked(null); onReady(current); }
      else {
        if (current.state === 'pending') setAttempts(0);
        setStage(`Server state: ${current.state}. ${current.state === 'pending' ? 'You may retry with the same selected file.' : 'Wait or choose a different file.'}`);
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not check file state.'); }
    finally { setBusy(false); }
  };

  const cancel = () => {
    Alert.alert('Cancel this upload?', 'An unattached upload will be discarded if the server permits cancellation.', [
      { text: 'Keep upload', style: 'cancel' },
      { text: 'Cancel', style: 'destructive', onPress: () => { void (async () => {
        transfer.current?.abort();
        if (intent) {
          try { await privateFileService.cancel(intent._id); onClear?.(); setIntent(null); setStage('Upload cancelled. Choose another file if needed.'); }
          catch (cause) { setError(`Cancellation is unconfirmed. ${cause instanceof Error ? cause.message : 'Check the file state.'}`); }
        }
        if (picked) { privateFileService.discardPicked(picked); setPicked(null); }
      })(); } },
    ]);
  };

  return <View style={styles.card}>
    <Text style={styles.title}>Private attachment</Text>
    <Text style={styles.muted}>{stage}</Text>
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    <AppButton label="Choose file" variant="secondary" onPress={() => void choose()} disabled={busy} />
    {!!picked && <AppButton label="Upload and scan" onPress={() => void upload(picked, intent)} loading={busy} disabled={attempts >= 2 || intent?.state === 'processing'} />}
    {!!intent && <AppButton label="Refresh upload state" variant="secondary" onPress={() => void refreshState()} disabled={busy} />}
    {(!!picked || !!intent) && <AppButton label="Cancel upload" variant="danger" onPress={cancel} />}
    {attempts >= 2 && <Text style={styles.muted}>Check the server state before retrying, or choose the file again.</Text>}
  </View>;
}

const styles = StyleSheet.create({
  card: { padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface, gap: spacing.sm },
  title: { color: palette.text, fontSize: 16, fontWeight: '800' }, muted: { color: palette.textMuted, fontSize: 13, lineHeight: 19 }, error: { color: palette.error, fontSize: 13, lineHeight: 19 },
});
