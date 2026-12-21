import { useEffect, useRef, useState } from 'react';
import * as Crypto from 'expo-crypto';
import * as ScreenCapture from 'expo-screen-capture';
import { Alert, AppState, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ApiError } from '@/api/client';
import { PrivateFileUpload } from '@/components/PrivateFileUpload';
import { AppButton, FormField } from '@/components/ui';
import { ConcernCategory, ConcernDraft, ConcernPage, PrivateConcern, concernCategories, privateConcernService } from '@/services/privateConcernService';
import { privateFileService } from '@/services/privateFileService';
import { isNativeFilePickerActive } from '@/services/nativeFilePicker';
import { palette, radius, spacing } from '@/theme/tokens';

type Mode = 'list' | 'view' | 'edit' | 'uncertain';
const blank = (): ConcernDraft => ({ category: 'other', subject: '', description: '', incidentDate: '', fileIds: [] });
const message = (error: unknown) => error instanceof Error ? error.message : 'The request could not be completed.';
const dateLabel = (value: string) => { const date = new Date(value); return Number.isFinite(date.getTime()) ? date.toLocaleDateString() : 'Date unavailable'; };

export function PrivateConcernsScreen({ onDirtyChange }: { onDirtyChange: (dirty: boolean) => void }) {
  const [mode, setMode] = useState<Mode>('list');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [list, setList] = useState<ConcernPage | null>(null);
  const [detail, setDetail] = useState<PrivateConcern | null>(null);
  const [draft, setDraft] = useState<ConcernDraft>(blank);
  const [uploadEpoch, setUploadEpoch] = useState(0);
  const [currentUploadId, setCurrentUploadId] = useState<string | null>(null);
  const [uploadDirty, setUploadDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [openingFile, setOpeningFile] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const saving = useRef(false);
  const foreground = useRef(true);
  const pickerResume = useRef(false);
  const captureKey = useRef(Crypto.randomUUID());
  const [captureProtected, setCaptureProtected] = useState(false);
  const [captureError, setCaptureError] = useState(false);

  useEffect(() => {
    let mounted = true;
    let acquired = false;
    const key = captureKey.current;
    void ScreenCapture.preventScreenCaptureAsync(key).then(() => {
      acquired = true;
      if (mounted) setCaptureProtected(true);
      else void ScreenCapture.allowScreenCaptureAsync(key);
    }).catch(() => { if (mounted) setCaptureError(true); });
    return () => { mounted = false; if (acquired) void ScreenCapture.allowScreenCaptureAsync(key); };
  }, []);
  useEffect(() => { onDirtyChange(mode === 'edit' || uploadDirty); return () => onDirtyChange(false); }, [mode, uploadDirty, onDirtyChange]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') {
        foreground.current = false;
        // ProtectedAppGate hides this retained caller and revalidates the
        // session before revealing it after the app-initiated picker returns.
        pickerResume.current = pickerResume.current || isNativeFilePickerActive();
        if (pickerResume.current) return;
        setMode('list'); setDetail(null); setDraft(blank()); setList(null); setCurrentUploadId(null); setUploadDirty(false);
        setError(null); setNotice(null);
      } else {
        foreground.current = true;
        pickerResume.current = false;
        setRevision(value => value + 1);
      }
    });
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    if (!captureProtected) return;
    let active = true;
    void Promise.resolve().then(() => { if (active && foreground.current) { setLoading(true); setList(null); } });
    if (foreground.current) void privateConcernService.list(page).then(result => { if (active && foreground.current) setList(result); })
      .catch(reason => { if (active && foreground.current) setError(message(reason)); })
      .finally(() => { if (active && foreground.current) setLoading(false); });
    return () => { active = false; };
  }, [page, revision, captureProtected]);

  const refresh = () => { setError(null); setNotice(null); setRevision(value => value + 1); };
  const open = async (id: string) => {
    if (busy) return;
    setBusy(true); setError(null); setDetail(null);
    try { const result = await privateConcernService.get(id); if (foreground.current) { setDetail(result); setMode('view'); } }
    catch (reason) { if (foreground.current) { setMode('list'); setError(message(reason)); } }
    finally { if (foreground.current) setBusy(false); }
  };
  const beginNew = () => { setDetail(null); setDraft(blank()); setCurrentUploadId(null); setUploadEpoch(value => value + 1); setMode('edit'); setError(null); setNotice(null); };
  const beginEdit = () => {
    if (!detail || detail.status !== 'submitted') return;
    setDraft({ category: detail.category, subject: detail.subject, description: detail.description, incidentDate: detail.incidentDate?.slice(0, 10) ?? '', fileIds: detail.fileIds });
    setCurrentUploadId(null); setUploadEpoch(value => value + 1); setMode('edit'); setError(null); setNotice(null);
  };
  const close = () => { setDetail(null); setDraft(blank()); setCurrentUploadId(null); setUploadDirty(false); setUploadEpoch(value => value + 1); setMode('list'); setError(null); };
  const save = async () => {
    if (saving.current || (uploadDirty && !currentUploadId)) return;
    if (!draft.subject.trim() || !draft.description.trim()) { setError('Enter a subject and description.'); return; }
    if (draft.subject.trim().length > 300 || draft.description.trim().length > 20000) { setError('The subject or description is too long.'); return; }
    const incident = draft.incidentDate ? new Date(draft.incidentDate) : null;
    if (incident && (!/^\d{4}-\d{2}-\d{2}$/.test(draft.incidentDate) || !Number.isFinite(incident.getTime()) || incident.toISOString().slice(0, 10) !== draft.incidentDate || incident.getTime() > Date.now())) { setError('Enter a valid incident date that is not in the future.'); return; }
    if (draft.fileIds.length > 5 || new Set(draft.fileIds).size !== draft.fileIds.length) { setError('Choose at most five distinct private files.'); return; }
    saving.current = true; setBusy(true); setError(null); setNotice(null);
    try {
      const saved = await privateConcernService.save(draft, detail ?? undefined);
      if (!foreground.current) return;
      setDetail(saved); setDraft(blank()); setCurrentUploadId(null); setUploadEpoch(value => value + 1); setMode('view');
      setNotice('The server confirmed your private concern.'); setRevision(value => value + 1);
    } catch (reason) {
      if (!foreground.current) return;
      setError(message(reason));
      if (!(reason instanceof ApiError) || ['NETWORK_ERROR', 'TIMEOUT', 'MAINTENANCE', 'SERVER_ERROR', 'UNKNOWN'].includes(reason.code)) {
        setMode('uncertain');
      } else if (reason.code === 'CONFLICT' || reason.code === 'FORBIDDEN' || reason.code === 'UNAUTHORIZED') {
        setMode('uncertain'); setDetail(null);
      }
    } finally { saving.current = false; if (foreground.current) setBusy(false); }
  };
  const preview = async (id: string) => {
    if (openingFile) return;
    setOpeningFile(id); setError(null);
    try { await privateFileService.preview(id); }
    catch (reason) { setError(message(reason)); }
    finally { setOpeningFile(null); }
  };

  if (!captureProtected) return <View style={styles.protectionGate}><Text style={styles.muted}>{captureError ? 'Private concerns cannot be shown because screen protection is unavailable on this device.' : 'Protecting private concerns…'}</Text></View>;

  return <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.heading}>Private concerns</Text>
      <Text style={styles.muted}>Reports here identify you to authorized university case handlers. They are separate from anonymous teaching feedback. Reports and evidence are retained by the university.</Text>
      {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>}
      {mode === 'list' && <>
        <View style={styles.row}><AppButton label="Refresh concerns" variant="secondary" onPress={refresh} disabled={loading || busy} /><AppButton label="Report a concern" onPress={beginNew} disabled={busy} /></View>
        {loading && <Text style={styles.muted}>Loading your reports…</Text>}
        {list?.rows.length === 0 && <Text style={styles.muted}>You have no reports on this page.</Text>}
        {list?.rows.map(item => <View key={item._id} style={styles.card}>
          <Text style={styles.title}>{item.subject}</Text><Text style={styles.muted}>{item.category} · {item.status.replace('_', ' ')} · {dateLabel(item.createdAt)}</Text>
          <AppButton label="Open report" variant="secondary" onPress={() => void open(item._id)} disabled={busy} />
        </View>)}
        {!!list && list.pages > 1 && <View style={styles.row}>
          <AppButton label="Previous" variant="secondary" onPress={() => setPage(value => value - 1)} disabled={page <= 1 || loading} />
          <Text style={styles.muted}>Page {list.page} of {list.pages}</Text>
          <AppButton label="Next" variant="secondary" onPress={() => setPage(value => value + 1)} disabled={page >= list.pages || loading} />
        </View>}
      </>}
      {mode === 'view' && detail && <View style={styles.card}>
        <Text style={styles.title}>{detail.subject}</Text>
        <Text style={styles.muted}>Status: {detail.status.replace('_', ' ')} · Category: {detail.category}</Text>
        {!!detail.incidentDate && <Text style={styles.muted}>Incident date: {dateLabel(detail.incidentDate)}</Text>}
        <Text style={styles.body}>{detail.description}</Text>
        <Text style={styles.title}>Private evidence</Text>
        {detail.fileIds.length === 0 && <Text style={styles.muted}>No current attachments.</Text>}
        {detail.fileIds.map((id, index) => <AppButton key={id} label={`Open evidence ${index + 1}`} variant="secondary" onPress={() => void preview(id)} loading={openingFile === id} disabled={openingFile !== null} />)}
        {detail.legacyFileCount > 0 && <Text style={styles.muted}>{detail.legacyFileCount} older attachment(s) require the web portal or university support.</Text>}
        <Text style={styles.title}>Updates shared with you</Text>
        {detail.studentUpdates.length === 0 && <Text style={styles.muted}>No shared updates yet.</Text>}
        {detail.studentUpdates.map((entry, index) => <View key={`${entry.occurredAt}:${index}`} style={styles.update}><Text style={styles.body}>{entry.message}</Text><Text style={styles.muted}>{new Date(entry.occurredAt).toLocaleString()}</Text></View>)}
        <AppButton label="Refresh report" variant="secondary" onPress={() => void open(detail._id)} disabled={busy} />
        {detail.status === 'submitted' && <AppButton label="Edit submitted report" variant="secondary" onPress={beginEdit} />}
        <AppButton label="Close report" variant="secondary" onPress={close} />
      </View>}
      {mode === 'edit' && <View style={styles.card}>
        <Text style={styles.title}>{detail ? 'Edit submitted report' : 'New private concern'}</Text>
        <Text style={styles.muted}>Only you and authorized case handlers can view this report. It is identifiable and cannot be submitted anonymously. Nothing is saved until the server confirms it.</Text>
        <Text style={styles.label}>Category</Text>
        <View style={styles.row}>{concernCategories.map(category => <AppButton key={category} label={category} variant={draft.category === category ? 'primary' : 'secondary'} onPress={() => setDraft(value => ({ ...value, category: category as ConcernCategory }))} disabled={busy} />)}</View>
        <FormField label="Subject" value={draft.subject} maxLength={300} onChangeText={subject => setDraft(value => ({ ...value, subject }))} editable={!busy} />
        <Text style={styles.label}>Describe your concern</Text>
        <TextInput accessibilityLabel="Describe your concern" style={styles.description} multiline textAlignVertical="top" value={draft.description} maxLength={20000} onChangeText={description => setDraft(value => ({ ...value, description }))} editable={!busy} />
        <FormField label="Incident date (optional, YYYY-MM-DD)" value={draft.incidentDate} maxLength={10} keyboardType="numbers-and-punctuation" onChangeText={incidentDate => setDraft(value => ({ ...value, incidentDate }))} editable={!busy} />
        <Text style={styles.title}>Protected evidence ({draft.fileIds.length}/5)</Text>
        {draft.fileIds.map((id, index) => <View key={id} style={styles.row}><Text style={styles.muted}>Evidence {index + 1}</Text><AppButton label={`Remove evidence ${index + 1}`} variant="secondary" onPress={() => setDraft(value => ({ ...value, fileIds: value.fileIds.filter(fileId => fileId !== id) }))} disabled={busy} /></View>)}
        {draft.fileIds.length < 5 && <PrivateFileUpload key={uploadEpoch} purpose="harassment-reports" recordId={detail?._id} onReady={file => {
          setDraft(value => ({ ...value, fileIds: value.fileIds.includes(file._id) ? value.fileIds : [...value.fileIds, file._id] })); setCurrentUploadId(file._id);
        }} onClear={() => { if (currentUploadId) setDraft(value => ({ ...value, fileIds: value.fileIds.filter(id => id !== currentUploadId) })); setCurrentUploadId(null); }} onDirtyChange={setUploadDirty} />}
        {!!currentUploadId && draft.fileIds.length < 5 && <AppButton label="Add another evidence file" variant="secondary" onPress={() => { setCurrentUploadId(null); setUploadEpoch(value => value + 1); }} />}
        <Text style={styles.muted}>Up to five scanned files can be attached. A selected or uploaded file is not part of the report until you save it.</Text>
        <AppButton label={detail ? 'Save changes' : 'Submit private concern'} onPress={() => Alert.alert('Save private concern?', 'Send this identifiable report to the university case workflow?', [{ text: 'Review', style: 'cancel' }, { text: 'Send', onPress: () => void save() }])} loading={busy} disabled={uploadDirty && !currentUploadId} />
        <AppButton label="Discard editor" variant="secondary" onPress={() => Alert.alert('Discard this editor?', 'Unsaved text and unattached files will be lost.', [{ text: 'Keep editing', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: () => { if (detail) setMode('view'); else close(); setDraft(blank()); setUploadEpoch(value => value + 1); } }])} disabled={busy} />
      </View>}
      {mode === 'uncertain' && <View style={styles.card}>
        <Text style={styles.title}>Save outcome unconfirmed</Text>
        <Text style={styles.muted}>The request may have reached the server. Refresh your own reports and inspect the current record before deciding what to do. This screen will not retry the write automatically.</Text>
        <AppButton label="Refresh my reports" onPress={() => { setDetail(null); setDraft(blank()); setMode('list'); refresh(); }} />
      </View>}
    </ScrollView>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.background },
  protectionGate: { flex: 1, backgroundColor: palette.background, padding: spacing.lg, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.md, paddingBottom: 100, gap: spacing.md },
  heading: { color: palette.text, fontSize: 26, fontWeight: '800' },
  card: { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  title: { color: palette.text, fontSize: 16, fontWeight: '700' },
  label: { color: palette.text, fontSize: 14, fontWeight: '700' },
  body: { color: palette.text, fontSize: 14, lineHeight: 21 },
  muted: { color: palette.textMuted, fontSize: 13, lineHeight: 19 },
  error: { color: palette.error, fontSize: 13, lineHeight: 19 },
  notice: { color: palette.primary, fontSize: 13, lineHeight: 19 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  update: { borderTopWidth: 1, borderTopColor: palette.border, paddingTop: spacing.sm, gap: spacing.xs },
  description: { minHeight: 130, borderWidth: 1, borderColor: palette.border, borderRadius: radius.sm, padding: spacing.md, color: palette.text, backgroundColor: palette.white, fontSize: 15 },
});
