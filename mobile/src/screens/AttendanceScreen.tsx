import { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ApiError } from '@/api/client';
import { isWriteOutcomeUncertain } from '@/api/writeOutcome';
import { AppButton, FormField } from '@/components/ui';
import { Allocation, AttendanceStatus, Page, Revision, Roster, StudentSummary, TeachingSession, attendanceService, refName, sessionWithLabels } from '@/services/attendanceService';
import { palette, radius, spacing } from '@/theme/tokens';

type Draft = Record<string, { status: AttendanceStatus | null; remarks: string }>;
const statuses: AttendanceStatus[] = ['present', 'absent', 'late', 'excused'];
const fromRoster = (roster: Roster): Draft => Object.fromEntries(roster.members.map(member => [member.studentId, { status: member.attendance?.status ?? null, remarks: member.attendance?.remarks ?? '' }]));

export function AttendanceScreen({ role, onDirtyChange }: { role: 'student' | 'lecturer'; onDirtyChange: (dirty: boolean) => void }) {
  const [page, setPage] = useState(1);
  const [list, setList] = useState<Page<TeachingSession> | null>(null);
  const [summary, setSummary] = useState<StudentSummary | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [roster, setRoster] = useState<Roster | null>(null);
  const [draft, setDraft] = useState<Draft>({});
  const [dirty, setDirty] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [conflict, setConflict] = useState<Roster | null>(null);
  const [reason, setReason] = useState('');
  const [history, setHistory] = useState<Page<Revision> | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [allocations, setAllocations] = useState<Page<Allocation> | null>(null);
  const [allocationPage, setAllocationPage] = useState(1);
  const [allocationId, setAllocationId] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [room, setRoom] = useState('');
  const [creating, setCreating] = useState(false);
  const [stateReason, setStateReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const requestId = useRef(0);

  useEffect(() => { onDirtyChange(dirty); return () => onDirtyChange(false); }, [dirty, onDirtyChange]);

  useEffect(() => {
    let current = true;
    void Promise.resolve().then(() => { if (current) { setBusy(true); setError(null); } });
    void (async () => {
      try {
        const sessions = await attendanceService.sessions(page);
        const ownSummary = role === 'student' ? await attendanceService.summary() : null;
        if (!current) return;
        setList(sessions);
        if (ownSummary) setSummary(ownSummary);
      } catch (cause) { if (current) setError(message(cause)); }
      finally { if (current) setBusy(false); }
    })();
    return () => { current = false; };
  }, [page, role]);

  useEffect(() => {
    if (role !== 'lecturer') return;
    let current = true;
    void attendanceService.allocations(allocationPage).then(result => { if (current) setAllocations(result); }).catch(cause => { if (current) setError(message(cause)); });
    return () => { current = false; };
  }, [allocationPage, role]);

  useEffect(() => {
    if (!selectedId) return;
    let current = true;
    void attendanceService.history(selectedId, historyPage).then(result => { if (current) setHistory(result); }).catch(cause => { if (current) setError(message(cause)); });
    return () => { current = false; };
  }, [selectedId, historyPage]);

  const refreshList = async () => {
    setBusy(true); setError(null);
    try {
      const sessions = await attendanceService.sessions(page);
      setList(sessions);
      if (role === 'student') setSummary(await attendanceService.summary());
    } catch (cause) { setError(message(cause)); }
    finally { setBusy(false); }
  };

  const open = async (id: string) => {
    const token = ++requestId.current;
    setSelectedId(id); setRoster(null); setConflict(null); setHistory(null); setHistoryPage(1); setError(null); setNotice(null); setReviewing(false); setDirty(false); setBusy(true);
    try {
      const result = await attendanceService.roster(id);
      if (token !== requestId.current) return;
      setRoster(result); setDraft(fromRoster(result)); setReason('');
    } catch (cause) { if (token === requestId.current) setError(message(cause)); }
    finally { if (token === requestId.current) setBusy(false); }
  };

  const leave = () => {
    const doLeave = () => { requestId.current++; setSelectedId(null); setRoster(null); setDraft({}); setDirty(false); setConflict(null); setReviewing(false); setError(null); setNotice(null); void refreshList(); };
    if (dirty) Alert.alert('Discard unsaved attendance?', 'Your roster changes have not been saved.', [{ text: 'Keep editing', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: doLeave }]);
    else doLeave();
  };

  const setMember = (id: string, change: Partial<Draft[string]>) => {
    setDraft(current => ({ ...current, [id]: { status: current[id]?.status ?? null, remarks: current[id]?.remarks ?? '', ...change } }));
    setDirty(true); setReviewing(false); setNotice(null);
  };

  const review = () => {
    setNotice(null);
    if (!roster || roster.members.some(member => !draft[member.studentId]?.status)) { setError('Select a status for every roster member.'); return; }
    if (roster.members.some(member => (draft[member.studentId]?.remarks.length ?? 0) > 500)) { setError('Remarks must be 500 characters or fewer.'); return; }
    if (roster.session.attendanceSavedAt && (!reason.trim() || reason.trim().length > 500)) { setError('A correction reason of 1 to 500 characters is required.'); return; }
    setError(null); setReviewing(true);
  };

  const save = async () => {
    if (!roster || !reviewing || saving || !roster.canWrite) return;
    const entries = roster.members.map(member => ({ studentId: member.studentId, status: draft[member.studentId].status as AttendanceStatus, remarks: draft[member.studentId].remarks.trim() }));
    setSaving(true); setError(null); setNotice(null);
    try {
      const result = await attendanceService.save(roster.session._id, roster.session.version, entries, roster.session.attendanceSavedAt ? reason.trim() : undefined);
      setDirty(false); setReviewing(false); setConflict(null); setReason('');
      setRoster({ ...roster, canWrite: false, session: { ...roster.session, version: result.version, attendanceSavedAt: new Date().toISOString() } });
      setNotice(`${result.saved} attendance records saved on the server. Refreshing the roster...`);
      try {
        const latest = await attendanceService.roster(roster.session._id);
        setRoster(latest); setDraft(fromRoster(latest)); setNotice(`${result.saved} attendance records saved on the server.`);
        void attendanceService.history(roster.session._id).then(setHistory).catch(() => undefined);
      } catch { setError('Save was confirmed, but the current roster could not be refreshed. Return to sessions and reopen before editing again.'); }
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === 'CONFLICT') {
        try { const latest = await attendanceService.roster(roster.session._id); setConflict(latest); setError('The session changed. Compare the current server version, then reload it before editing or saving again. Your unsaved choices remain visible until you decide.'); }
        catch (reloadError) { setError(`The session changed, and its current roster could not be loaded: ${message(reloadError)}`); }
      } else {
        try { setConflict(await attendanceService.roster(roster.session._id)); }
        catch { /* Keep the unconfirmed state until a later server read succeeds. */ }
        setError(isWriteOutcomeUncertain(cause) ? `Save is unconfirmed. Check the current server roster before deciding whether to retry. ${message(cause)}` : message(cause));
      }
      setReviewing(false);
    } finally { setSaving(false); }
  };

  const adoptServer = () => {
    if (!conflict) return;
    Alert.alert('Discard local edits?', 'Use the current server roster and version. Your unsaved changes will be lost.', [
      { text: 'Keep edits', style: 'cancel' },
      { text: 'Use server roster', style: 'destructive', onPress: () => { setRoster(conflict); setDraft(fromRoster(conflict)); setConflict(null); setDirty(false); setReviewing(false); setReason(''); setError(null); setNotice(null); } },
    ]);
  };

  const checkCurrentRoster = async () => {
    if (!selectedId) return;
    setBusy(true); setNotice(null);
    try {
      const latest = await attendanceService.roster(selectedId);
      if (dirty) setConflict(latest);
      else { setRoster(latest); setDraft(fromRoster(latest)); setConflict(null); }
      setError(null);
    } catch (cause) { setError(message(cause)); }
    finally { setBusy(false); }
  };

  const changeState = async (status: 'held' | 'cancelled') => {
    if (!roster || busy) return;
    setNotice(null);
    if (!stateReason.trim() || stateReason.trim().length > 500) { setError('Enter a reason of 1 to 500 characters.'); return; }
    setBusy(true); setError(null);
    try {
      await attendanceService.state(roster.session._id, status, roster.session.version, stateReason.trim());
      setRoster({ ...roster, canWrite: false, session: { ...roster.session, status, version: roster.session.version + 1 } });
      setStateReason(''); setNotice(`Session marked ${status} on the server.`);
      try { const latest = await attendanceService.roster(roster.session._id); setRoster(latest); setDraft(fromRoster(latest)); }
      catch { setError('State change was confirmed, but the roster could not be refreshed. Reopen the session before editing.'); }
    } catch (cause) { setError(isWriteOutcomeUncertain(cause) ? `Change is unconfirmed. Refresh the session before trying again. ${message(cause)}` : message(cause)); }
    finally { setBusy(false); }
  };

  const createSession = async () => {
    setNotice(null);
    if (!allocationId || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) { setError('Choose an allocation and enter a date (YYYY-MM-DD) and times (HH:mm).'); return; }
    setBusy(true); setError(null);
    try { const created = await attendanceService.create(allocationId, date, startTime, endTime, room.trim()); setCreating(false); setDate(''); setStartTime(''); setEndTime(''); setRoom(''); void refreshList(); await open(created._id); setNotice('Session created on the server.'); }
    catch (cause) { setError(isWriteOutcomeUncertain(cause) ? `Creation is unconfirmed. Refresh sessions before retrying. ${message(cause)}` : message(cause)); }
    finally { setBusy(false); }
  };

  return <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.heading}>{role === 'student' ? 'My attendance' : 'Teaching attendance'}</Text>
      {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {notice && <Text style={styles.notice}>{notice}</Text>}
      {selectedId ? <>
        <AppButton label="Back to sessions" variant="secondary" onPress={leave} />
        <AppButton label="Check current roster" variant="secondary" onPress={() => void checkCurrentRoster()} loading={busy} />
        {busy && !roster && <Text style={styles.muted}>Loading session...</Text>}
        {roster && <>
          <SessionCard session={sessionWithLabels(roster.session, list?.rows.find(session => session._id === roster.session._id))} />
          {role === 'lecturer' && roster.session.status === 'scheduled' && !dirty && <View style={styles.card}>
            <Text style={styles.title}>Confirm session state</Text>
            <Text style={styles.muted}>A session can be confirmed held only after it ends. The server checks your allocation and time window.</Text>
            <TextInput style={styles.input} value={stateReason} onChangeText={setStateReason} maxLength={500} placeholder="Reason for state change" accessibilityLabel="Reason for session state change" />
            <AppButton label="Confirm held" onPress={() => void changeState('held')} loading={busy} />
            <AppButton label="Cancel session" variant="danger" onPress={() => Alert.alert('Cancel session?', 'This session cannot be reopened.', [{ text: 'Keep session', style: 'cancel' }, { text: 'Cancel session', style: 'destructive', onPress: () => void changeState('cancelled') }])} disabled={busy} />
          </View>}
          {role === 'student' && <View style={styles.card}><Text style={styles.title}>My record</Text><Text style={styles.body}>{roster.members[0]?.attendance?.status ?? 'Not marked'}</Text><Text style={styles.muted}>{roster.members[0]?.attendance?.remarks || 'No remarks'}</Text></View>}
          {role === 'lecturer' && <View style={styles.card}>
            <Text style={styles.title}>Roster ({roster.members.length})</Text>
            <Text style={styles.muted}>{roster.canWrite ? 'Select a status for every member, then review and save together.' : 'Read only. Marking is permitted only for an ended, held session within your active allocation and marking window.'}</Text>
            {roster.members.map(member => <View key={member.studentId} style={styles.member}>
              <Text style={styles.memberName}>{member.name} · {member.code}</Text>
              <View style={styles.choices}>{statuses.map(status => <Pressable key={status} accessibilityRole="button" accessibilityLabel={`${member.name}: ${status}`} accessibilityState={{ selected: draft[member.studentId]?.status === status, disabled: !roster.canWrite || reviewing }} disabled={!roster.canWrite || reviewing} onPress={() => setMember(member.studentId, { status })} style={[styles.choice, draft[member.studentId]?.status === status && styles.choiceActive]}><Text style={draft[member.studentId]?.status === status ? styles.choiceTextActive : styles.choiceText}>{status}</Text></Pressable>)}</View>
              {roster.canWrite && !reviewing ? <TextInput style={styles.input} value={draft[member.studentId]?.remarks ?? ''} onChangeText={remarks => setMember(member.studentId, { remarks })} maxLength={500} placeholder="Optional remarks" accessibilityLabel={`Remarks for ${member.name}`} /> : !!draft[member.studentId]?.remarks && <Text style={styles.muted}>Remarks: {draft[member.studentId].remarks}</Text>}
            </View>)}
            {roster.canWrite && roster.session.attendanceSavedAt && <><Text style={styles.label}>Correction reason</Text><TextInput style={styles.input} value={reason} onChangeText={value => { setReason(value); setDirty(true); setReviewing(false); }} maxLength={500} placeholder="Explain the correction" accessibilityLabel="Correction reason" /></>}
            {roster.canWrite && (reviewing ? <><Text style={styles.muted}>Review: {roster.members.length} members. No change is saved until you confirm.</Text><AppButton label="Edit roster" variant="secondary" onPress={() => setReviewing(false)} /><AppButton label="Save complete roster" onPress={() => void save()} loading={saving} /></> : <AppButton label="Review complete roster" onPress={review} disabled={saving} />)}
          </View>}
          {conflict && <View style={styles.card}><Text style={styles.title}>Server version {conflict.session.version}</Text><Text style={styles.muted}>Your draft used version {roster.session.version}. Current server marks: {conflict.members.map(member => `${member.code}: ${member.attendance?.status ?? 'unmarked'}`).join(', ') || 'No members'}.</Text><AppButton label="Use current server roster" variant="secondary" onPress={adoptServer} /></View>}
          <View style={styles.card}><Text style={styles.title}>Revision history</Text>{history?.rows.length === 0 && <Text style={styles.muted}>No changes recorded.</Text>}{history?.rows.map(item => <Text key={item._id} style={styles.muted}>{new Date(item.occurredAt).toLocaleString()}: {item.previousStatus} → {item.status}. {item.reason}</Text>)}{!!history && history.pages > 1 && <View style={styles.pages}><AppButton label="Previous history" variant="secondary" disabled={historyPage <= 1} onPress={() => setHistoryPage(value => value - 1)} /><Text style={styles.muted}>{history.page} / {history.pages}</Text><AppButton label="Next history" variant="secondary" disabled={historyPage >= history.pages} onPress={() => setHistoryPage(value => value + 1)} /></View>}</View>
        </>}
      </> : <>
        {role === 'student' && summary && <View style={styles.card}><Text style={styles.title}>Held sessions: {summary.heldSessions}</Text><Text style={styles.body}>Attended: {summary.attended} · Excused: {summary.excused} · Unmarked: {summary.unmarked}</Text><Text style={styles.body}>Attendance: {summary.percentage === null ? 'Unavailable until all held sessions are marked' : `${summary.percentage.toFixed(1)}%`}</Text><Text style={styles.muted}>Denominator: {summary.denominator}. Legacy records: {summary.legacyRecords}, excluded from this percentage.</Text></View>}
        {role === 'lecturer' && <View style={styles.card}><Text style={styles.title}>Create a session</Text><AppButton label={creating ? 'Hide form' : 'New session'} variant="secondary" onPress={() => setCreating(value => !value)} />{creating && <>
          <Text style={styles.muted}>Choose an active teaching allocation. Times use the university academic timezone; the server checks future dates and conflicts.</Text>
          {allocations?.rows.map(allocation => <Pressable key={allocation._id} onPress={() => setAllocationId(allocation._id)} accessibilityRole="button" accessibilityState={{ selected: allocationId === allocation._id }} style={[styles.choice, allocationId === allocation._id && styles.choiceActive]}><Text style={allocationId === allocation._id ? styles.choiceTextActive : styles.choiceText}>{refName(allocation.subjectId, 'Subject')} · {refName(allocation.classId, 'Class')}</Text></Pressable>)}
          {allocations?.rows.length === 0 && <Text style={styles.muted}>No active allocations available.</Text>}
          {!!allocations && allocations.pages > 1 && <View style={styles.pages}><AppButton label="Previous allocations" variant="secondary" disabled={allocationPage <= 1} onPress={() => setAllocationPage(value => value - 1)} /><Text style={styles.muted}>{allocations.page} / {allocations.pages}</Text><AppButton label="Next allocations" variant="secondary" disabled={allocationPage >= allocations.pages} onPress={() => setAllocationPage(value => value + 1)} /></View>}
          <FormField label="Session date (YYYY-MM-DD)" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" autoCapitalize="none" />
          <FormField label="Start time (HH:mm)" value={startTime} onChangeText={setStartTime} placeholder="09:00" autoCapitalize="none" />
          <FormField label="End time (HH:mm)" value={endTime} onChangeText={setEndTime} placeholder="10:00" autoCapitalize="none" />
          <FormField label="Room (optional)" value={room} onChangeText={setRoom} maxLength={120} placeholder="Room name" />
          <AppButton label="Create session" onPress={() => void createSession()} loading={busy} />
        </>}</View>}
        {busy && <Text style={styles.muted}>Loading attendance...</Text>}
        {list?.rows.length === 0 && <Text style={styles.muted}>No sessions available.</Text>}
        {list?.rows.map(session => <View key={session._id} style={styles.card}><SessionCard session={session} /><AppButton label={role === 'student' ? 'View my record' : 'Open roster'} variant="secondary" onPress={() => void open(session._id)} /></View>)}
        <AppButton label="Refresh sessions" variant="secondary" onPress={() => void refreshList()} loading={busy} />
        {!!list && list.pages > 1 && <View style={styles.pages}><AppButton label="Previous" variant="secondary" disabled={page <= 1} onPress={() => setPage(value => value - 1)} /><Text style={styles.muted}>{list.page} / {list.pages}</Text><AppButton label="Next" variant="secondary" disabled={page >= list.pages} onPress={() => setPage(value => value + 1)} /></View>}
      </>}
    </ScrollView>
  </KeyboardAvoidingView>;
}

function SessionCard({ session }: { session: TeachingSession }) {
  return <View style={styles.session}><Text style={styles.title}>{refName(session.subjectId, 'Subject')} · {refName(session.classId, 'Class')}</Text><Text style={styles.body}>{new Date(session.startsAt).toLocaleString()} – {new Date(session.endsAt).toLocaleTimeString()} (device time)</Text><Text style={styles.muted}>{session.status} · {session.timeZone}{session.room ? ` · Room ${session.room}` : ''}</Text>{session.markingDeadline && <Text style={styles.muted}>Marking deadline: {new Date(session.markingDeadline).toLocaleString()} (device time)</Text>}</View>;
}

function message(value: unknown): string { return value instanceof Error ? value.message : 'Request failed. Please try again.'; }

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.background }, content: { padding: spacing.md, paddingBottom: 100, gap: spacing.md },
  heading: { color: palette.text, fontSize: 27, fontWeight: '800' }, title: { color: palette.text, fontSize: 16, fontWeight: '800' },
  body: { color: palette.text, fontSize: 14, lineHeight: 20 }, muted: { color: palette.textMuted, fontSize: 13, lineHeight: 19 },
  error: { color: palette.error, fontSize: 13, lineHeight: 19 }, notice: { color: palette.success, fontSize: 13, lineHeight: 19 },
  card: { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  session: { gap: spacing.xs }, member: { borderTopWidth: 1, borderTopColor: palette.border, paddingTop: spacing.sm, gap: spacing.sm },
  memberName: { color: palette.text, fontSize: 14, fontWeight: '700' }, label: { color: palette.text, fontSize: 14, fontWeight: '700' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }, choice: { borderWidth: 1, borderColor: palette.border, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, backgroundColor: palette.surfaceMuted },
  choiceActive: { backgroundColor: palette.primary, borderColor: palette.primary }, choiceText: { color: palette.text, fontSize: 13, textTransform: 'capitalize' }, choiceTextActive: { color: palette.white, fontSize: 13, textTransform: 'capitalize' },
  input: { minHeight: 44, borderWidth: 1, borderColor: palette.border, borderRadius: radius.sm, backgroundColor: palette.white, color: palette.text, padding: spacing.sm, fontSize: 14 },
  pages: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
});
