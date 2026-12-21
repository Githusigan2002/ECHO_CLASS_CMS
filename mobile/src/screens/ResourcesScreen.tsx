import { useEffect, useRef, useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui';
import { privateFileService } from '@/services/privateFileService';
import { LearningResource, ResourcePage, resourceRefName, resourceService } from '@/services/resourceService';
import { palette, radius, spacing } from '@/theme/tokens';

export function ResourcesScreen({ role }: { role: 'student' | 'lecturer' }) {
  const [page, setPage] = useState(1);
  const [list, setList] = useState<ResourcePage | null>(null);
  const [loadedPage, setLoadedPage] = useState<number | null>(null);
  const [selected, setSelected] = useState<LearningResource | null>(null);
  const [loading, setLoading] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const transfer = useRef<AbortController | null>(null);

  useEffect(() => {
    let current = true;
    void Promise.resolve().then(() => { if (current) { setLoading(true); setLoadedPage(null); setError(null); } });
    void resourceService.list(page).then(result => { if (current) { setList(result); setLoadedPage(page); } })
      .catch(cause => { if (current) setError(cause instanceof Error ? cause.message : 'Could not load learning resources.'); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [page]);

  useEffect(() => () => { transfer.current?.abort(); }, []);

  const refresh = async () => {
    setLoading(true); setError(null);
    try { const result = await resourceService.list(page); setList(result); setLoadedPage(page); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not refresh learning resources.'); }
    finally { setLoading(false); }
  };

  const open = async (id: string) => {
    setLoading(true); setError(null);
    try { setSelected(await resourceService.detail(id)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not open this resource.'); }
    finally { setLoading(false); }
  };

  const preview = async (id: string) => {
    const controller = new AbortController(); transfer.current = controller;
    setOpening(id); setError(null);
    try { await privateFileService.preview(id, controller.signal); }
    catch (cause) { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not open this private file.'); }
    finally { if (transfer.current === controller) transfer.current = null; setOpening(null); }
  };

  const publicLink = async (address: string) => {
    try {
      const url = new URL(address);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error();
      await Linking.openURL(url.href);
    } catch { setError('This public link could not be opened.'); }
  };

  const resource = selected;
  const visible = loadedPage === page ? list : null;
  return <ScrollView style={styles.root} contentContainerStyle={styles.content}>
    <Text style={styles.heading}>Learning resources</Text>
    <Text style={styles.muted}>Private files open through your signed-in session. Opening a file in another app may leave a copy there.</Text>
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {resource ? <>
      <AppButton label="Back to resources" variant="secondary" onPress={() => { transfer.current?.abort(); setSelected(null); setError(null); }} />
      <View style={styles.card}>
        <Text style={styles.title}>{resource.title}</Text>
        <Text style={styles.muted}>{resourceRefName(resource.subjectId, 'Subject')} · {resourceRefName(resource.classId, 'Class')}</Text>
        {role === 'lecturer' && <Text style={styles.muted}>{resource.isPublished ? 'Published' : 'Draft'}</Text>}
        {!!resource.description && <Text style={styles.body}>{resource.description}</Text>}
        {resource.fileIds?.map((fileId, index) => <AppButton key={fileId} label={opening === fileId ? 'Opening private file...' : `Open private attachment ${index + 1}`} variant="secondary" onPress={() => void preview(fileId)} loading={opening === fileId} disabled={opening !== null} />)}
        {!!resource.externalUrl && <AppButton label="Open public link" variant="secondary" onPress={() => Alert.alert('Open public link?', 'This link opens outside ECHO CLASS.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Open', onPress: () => void publicLink(resource.externalUrl!) }])} />}
        {!resource.fileIds?.length && !resource.externalUrl && <Text style={styles.muted}>{resource.legacyFileCount ? 'A legacy file is unavailable in the private-file viewer.' : 'No available attachment or link.'}</Text>}
        {opening && <AppButton label="Cancel download" variant="secondary" onPress={() => transfer.current?.abort()} />}
      </View>
    </> : <>
      {loading && <Text style={styles.muted}>Loading resources...</Text>}
      {visible?.rows.length === 0 && <Text style={styles.muted}>No learning resources available.</Text>}
      {visible?.rows.map(item => <View key={item._id} style={styles.card}><Text style={styles.title}>{item.title}</Text><Text style={styles.muted}>{resourceRefName(item.subjectId, 'Subject')} · {item.resourceType || 'Resource'}</Text><AppButton label="View resource" variant="secondary" onPress={() => void open(item._id)} /></View>)}
      <AppButton label="Refresh resources" variant="secondary" onPress={() => void refresh()} loading={loading} />
      {!!visible && visible.pages > 1 && <View style={styles.pages}><AppButton label="Previous" variant="secondary" disabled={page <= 1} onPress={() => setPage(value => value - 1)} /><Text style={styles.muted}>{visible.page} / {visible.pages}</Text><AppButton label="Next" variant="secondary" disabled={page >= visible.pages} onPress={() => setPage(value => value + 1)} /></View>}
    </>}
  </ScrollView>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.background }, content: { padding: spacing.md, paddingBottom: 100, gap: spacing.md },
  heading: { color: palette.text, fontSize: 27, fontWeight: '800' }, title: { color: palette.text, fontSize: 16, fontWeight: '800' },
  body: { color: palette.text, fontSize: 14, lineHeight: 21 }, muted: { color: palette.textMuted, fontSize: 13, lineHeight: 19 }, error: { color: palette.error, fontSize: 13, lineHeight: 19 },
  card: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  pages: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' },
});
