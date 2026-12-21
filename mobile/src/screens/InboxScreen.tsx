import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppButton, FormField } from '@/components/ui';
import { attendanceService, Allocation, refName } from '@/services/attendanceService';
import { Announcement, communicationService, Notification, NoticeInput, Page } from '@/services/communicationService';
import { palette, radius, spacing } from '@/theme/tokens';

type Section = 'announcements' | 'notifications';
type Destination = 'attendance' | 'resources' | 'coursework';
const rolePath = (role: 'student' | 'lecturer', path: string) => path.startsWith(`/${role}/`) ? path.slice(role.length + 2) : null;
const recordId = (value: string | { _id: string } | null | undefined) => typeof value === 'string' ? value : value?._id ?? '';
const date = (value: string) => { const parsed = new Date(value); return Number.isNaN(parsed.getTime()) ? 'Date unavailable' : parsed.toLocaleString(); };
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Request failed. Refresh and try again.';

export function InboxScreen({ role, userId, onDirtyChange, onNavigate }: {
  role: 'student' | 'lecturer'; userId: string; onDirtyChange: (dirty: boolean) => void; onNavigate: (destination: Destination) => void;
}) {
  const [section, setSection] = useState<Section>('announcements');
  const [announcements, setAnnouncements] = useState<Page<Announcement> | null>(null);
  const [notifications, setNotifications] = useState<Page<Notification> | null>(null);
  const [unread, setUnread] = useState<number | null>(null);
  const [selectedNotice, setSelectedNotice] = useState<Announcement | null>(null);
  const [selectedNotification, setSelectedNotification] = useState<Notification | null>(null);
  const [noticeForm, setNoticeForm] = useState<NoticeInput | null>(null);
  const [formOriginal, setFormOriginal] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [allocations, setAllocations] = useState<Page<Allocation> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uncertainSave, setUncertainSave] = useState(false);

  const dirty = !!noticeForm && JSON.stringify(noticeForm) !== formOriginal;
  useEffect(() => { onDirtyChange(dirty); return () => onDirtyChange(false); }, [dirty, onDirtyChange]);
  useEffect(() => {
    let active = true;
    void communicationService.announcements(1).then(value => { if (active) setAnnouncements(value); })
      .catch(failure => { if (active) setError(errorText(failure)); });
    return () => { active = false; };
  }, [userId]);

  async function refresh(target = section, requestedPage?: number) {
    setBusy(true); setError(null);
    try {
      if (target === 'announcements') {
        const next = await communicationService.announcements(requestedPage ?? announcements?.page ?? 1);
        setAnnouncements(next);
      } else {
        const [next, count] = await Promise.all([communicationService.notifications(requestedPage ?? notifications?.page ?? 1), communicationService.unread()]);
        setNotifications(next); setUnread(count);
      }
    } catch (failure) { setError(errorText(failure)); }
    finally { setBusy(false); }
  }

  function switchSection(next: Section) {
    if (next === section) return;
    const go = () => { setNoticeForm(null); setSelectedNotice(null); setSelectedNotification(null); setSection(next); void refresh(next, 1); };
    if (dirty) Alert.alert('Discard unsaved notice?', 'Your changes have not been saved.', [{ text: 'Keep editing', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: go }]);
    else go();
  }

  async function openNotice(value: string) {
    setBusy(true); setError(null);
    try { setSelectedNotice(await communicationService.announcement(value)); setSelectedNotification(null); }
    catch (failure) { setSelectedNotice(null); setError(`Announcement unavailable. ${errorText(failure)}`); }
    finally { setBusy(false); }
  }

  async function openNotification(value: string) {
    setBusy(true); setError(null);
    try { setSelectedNotification(await communicationService.notification(value)); setSelectedNotice(null); }
    catch (failure) { setSelectedNotification(null); setError(`Update unavailable. ${errorText(failure)}`); }
    finally { setBusy(false); }
  }

  async function changeRead(value: Notification) {
    setBusy(true); setError(null);
    try { setSelectedNotification(await communicationService.setRead(value._id, !value.isRead)); await refresh('notifications'); }
    catch (failure) { setSelectedNotification(null); setError(`Read status was not confirmed. Refresh updates before changing it again. ${errorText(failure)}`); }
    finally { setBusy(false); }
  }

  async function openDestination(value: Notification) {
    setBusy(true); setError(null);
    try {
      // Resolve from the server on each tap. Its access check can reject expired or revoked sources.
      const category = rolePath(role, await communicationService.destination(value._id));
      if (category === 'announcements' && value.relatedEntityId) { setSection('announcements'); await refresh('announcements', 1); await openNotice(value.relatedEntityId); return; }
      if (category === 'resources') { onNavigate('resources'); return; }
      if (category === 'attendance') { onNavigate('attendance'); return; }
      if (['assignments', 'practicals', 'grades', 'assignment-submissions', 'practical-submissions'].includes(category ?? '')) { onNavigate('coursework'); return; }
      setError('This update has no supported destination in the Android app.');
    } catch (failure) { setError(`Destination unavailable. ${errorText(failure)}`); }
    finally { setBusy(false); }
  }

  async function loadClasses(page = 1) {
    setBusy(true); setError(null);
    try { setAllocations(await attendanceService.allocations(page)); }
    catch (failure) { setError(`Could not load assigned classes. ${errorText(failure)}`); }
    finally { setBusy(false); }
  }

  function startForm(notice?: Announcement) {
    const input: NoticeInput = {
      title: notice?.title ?? '', message: notice?.message ?? '', priority: notice?.priority ?? 'normal',
      targetRoles: ['student'], targetClassId: recordId(notice?.targetClassId),
      publishedAt: notice?.publishedAt ?? new Date().toISOString(), expiresAt: notice?.expiresAt ?? null,
    };
    setNoticeForm(input); setFormOriginal(JSON.stringify(input)); setEditingId(notice?._id ?? null); setUncertainSave(false);
    void loadClasses();
  }

  async function save() {
    if (!noticeForm || busy || uncertainSave) return;
    const input = { ...noticeForm, title: noticeForm.title.trim(), message: noticeForm.message.trim() };
    if (!input.title || input.title.length > 300 || !input.message || input.message.length > 10000 || !input.targetClassId) { setError('Add a title (up to 300 characters), message (up to 10,000) and assigned class.'); return; }
    const publish = new Date(input.publishedAt), expiry = input.expiresAt ? new Date(input.expiresAt) : null;
    if (Number.isNaN(publish.getTime()) || expiry && (Number.isNaN(expiry.getTime()) || expiry <= publish)) { setError('Enter a valid publication date and an expiry after it. Use ISO date and time.'); return; }
    setBusy(true); setError(null);
    try {
      const saved = await communicationService.saveAnnouncement(editingId, { ...input, publishedAt: publish.toISOString(), expiresAt: expiry?.toISOString() ?? null });
      setNoticeForm(null); setSelectedNotice(saved); await refresh('announcements', 1);
    } catch (failure) { setUncertainSave(true); setError(`Save was not confirmed. Refresh announcements before another attempt. ${errorText(failure)}`); }
    finally { setBusy(false); }
  }

  const page = section === 'announcements' ? announcements : notifications;
  return <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Text style={styles.heading}>Inbox</Text>
    <Text style={styles.muted}>Class notices and updates for your account</Text>
    <View style={styles.row}>
      <AppButton label="Announcements" variant={section === 'announcements' ? 'primary' : 'secondary'} onPress={() => switchSection('announcements')} />
      <AppButton label={unread === null ? 'Updates' : `Updates (${unread})`} variant={section === 'notifications' ? 'primary' : 'secondary'} onPress={() => switchSection('notifications')} />
    </View>
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    <AppButton label="Refresh" variant="secondary" disabled={busy} onPress={() => void refresh(section, 1)} />
    {section === 'announcements' && role === 'lecturer' && !noticeForm && <AppButton label="New class notice" onPress={() => startForm()} />}
    {noticeForm && <View style={styles.card}>
      <Text style={styles.title}>{editingId ? 'Edit class notice' : 'New class notice'}</Text>
      <Text style={styles.muted}>Only students in your assigned class can receive this notice.</Text>
      <FormField label="Title" value={noticeForm.title} maxLength={300} onChangeText={title => setNoticeForm({ ...noticeForm, title })} />
      <FormField label="Message" value={noticeForm.message} maxLength={10000} multiline style={styles.messageInput} onChangeText={message => setNoticeForm({ ...noticeForm, message })} />
      <Text style={styles.label}>Assigned class</Text>
      {allocations?.rows.length === 0 && <Text style={styles.muted}>No active assigned classes.</Text>}
      {allocations?.rows.map(allocation => { const classId = recordId(allocation.classId); return <Pressable key={allocation._id} accessibilityRole="radio" accessibilityState={{ checked: noticeForm.targetClassId === classId }} style={styles.choice} onPress={() => setNoticeForm({ ...noticeForm, targetClassId: classId })}><Text style={styles.body}>{noticeForm.targetClassId === classId ? '● ' : '○ '}{refName(allocation.classId, 'Class')}</Text></Pressable>; })}
      {!!allocations && allocations.pages > 1 && <View style={styles.row}><AppButton label="Previous classes" variant="secondary" disabled={busy || allocations.page <= 1} onPress={() => void loadClasses(allocations.page - 1)} /><Text style={styles.muted}>{allocations.page}/{allocations.pages}</Text><AppButton label="Next classes" variant="secondary" disabled={busy || allocations.page >= allocations.pages} onPress={() => void loadClasses(allocations.page + 1)} /></View>}
      <Text style={styles.label}>Priority</Text>
      <View style={styles.row}>{(['low', 'normal', 'high', 'urgent'] as const).map(priority => <Pressable key={priority} accessibilityRole="radio" accessibilityState={{ checked: noticeForm.priority === priority }} style={styles.choice} onPress={() => setNoticeForm({ ...noticeForm, priority })}><Text style={styles.body}>{noticeForm.priority === priority ? '● ' : '○ '}{priority}</Text></Pressable>)}</View>
      <FormField label="Publish at (ISO date and time)" value={noticeForm.publishedAt} autoCapitalize="none" onChangeText={publishedAt => setNoticeForm({ ...noticeForm, publishedAt })} />
      <FormField label="Expiry (ISO date and time, optional)" value={noticeForm.expiresAt ?? ''} autoCapitalize="none" onChangeText={expiresAt => setNoticeForm({ ...noticeForm, expiresAt: expiresAt || null })} />
      <AppButton label={uncertainSave ? 'Review server state before editing' : 'Save notice'} loading={busy} disabled={uncertainSave} onPress={() => void save()} />
      <AppButton label="Discard changes" variant="secondary" onPress={() => { setNoticeForm(null); setUncertainSave(false); }} />
    </View>}
    {section === 'announcements' && selectedNotice && !noticeForm && <View style={styles.card}>
      <Text style={styles.title}>{selectedNotice.title}</Text>
      <Text style={styles.muted}>{date(selectedNotice.publishedAt)} · {selectedNotice.priority}</Text>
      <Text style={styles.body}>{selectedNotice.message}</Text>
      {selectedNotice.expiresAt && <Text style={styles.muted}>Expires {date(selectedNotice.expiresAt)}</Text>}
      {role === 'lecturer' && recordId(selectedNotice.createdByUserId) === userId && <AppButton label="Edit my notice" variant="secondary" onPress={() => startForm(selectedNotice)} />}
      <AppButton label="Close detail" variant="secondary" onPress={() => setSelectedNotice(null)} />
    </View>}
    {section === 'notifications' && selectedNotification && <View style={styles.card}>
      <Text style={styles.title}>{selectedNotification.title}</Text>
      <Text style={styles.muted}>{date(selectedNotification.createdAt)}</Text>
      <Text style={styles.body}>{selectedNotification.message}</Text>
      <AppButton label={selectedNotification.isRead ? 'Mark unread' : 'Mark read'} disabled={busy} onPress={() => void changeRead(selectedNotification)} />
      <AppButton label="Open related item" variant="secondary" disabled={busy} onPress={() => void openDestination(selectedNotification)} />
      <AppButton label="Close detail" variant="secondary" onPress={() => setSelectedNotification(null)} />
    </View>}
    {section === 'announcements' ? announcements?.rows.map(row => <Pressable key={row._id} accessibilityRole="button" style={styles.card} onPress={() => void openNotice(row._id)}><Text style={styles.title}>{row.title}</Text><Text style={styles.muted}>{date(row.publishedAt)} · {row.priority}</Text><Text style={styles.body} numberOfLines={2}>{row.message}</Text></Pressable>) : notifications?.rows.map(row => <Pressable key={row._id} accessibilityRole="button" style={styles.card} onPress={() => void openNotification(row._id)}><Text style={styles.title}>{row.isRead ? '' : '● '}{row.title}</Text><Text style={styles.muted}>{date(row.createdAt)}</Text><Text style={styles.body}>{row.message}</Text></Pressable>)}
    {page?.rows.length === 0 && <Text style={styles.muted}>No {section === 'announcements' ? 'announcements' : 'updates'} available.</Text>}
    {!!page && page.pages > 1 && <View style={styles.row}><AppButton label="Previous" variant="secondary" disabled={busy || page.page <= 1} onPress={() => void refresh(section, page.page - 1)} /><Text style={styles.muted}>{page.page}/{page.pages}</Text><AppButton label="Next" variant="secondary" disabled={busy || page.page >= page.pages} onPress={() => void refresh(section, page.page + 1)} /></View>}
  </ScrollView>;
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: 120, gap: spacing.md },
  heading: { color: palette.text, fontSize: 27, fontWeight: '800' },
  title: { color: palette.text, fontSize: 16, fontWeight: '700' },
  label: { color: palette.text, fontSize: 13, fontWeight: '700' },
  body: { color: palette.text, fontSize: 14, lineHeight: 21 },
  muted: { color: palette.textMuted, fontSize: 13, lineHeight: 19 },
  error: { color: palette.error, fontSize: 13, lineHeight: 19 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  card: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  choice: { borderWidth: 1, borderColor: palette.border, borderRadius: radius.sm, padding: spacing.sm },
  messageInput: { minHeight: 130, textAlignVertical: 'top' },
});
