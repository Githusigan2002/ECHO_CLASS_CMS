import { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ApiError } from '@/api/client';
import { AppButton } from '@/components/ui';
import { PrivateFileUpload } from '@/components/PrivateFileUpload';
import { CourseworkSubmission, CourseworkTask, Page, SubjectGrade, TaskKind, courseworkService, submissionKind, taskSubject } from '@/services/courseworkService';
import { PrivateFileView, privateFileService } from '@/services/privateFileService';
import { palette, radius, spacing } from '@/theme/tokens';

type Section = TaskKind | 'grades';
const errorMessage = (value: unknown) => value instanceof Error ? value.message : 'Request failed. Please try again.';

export function CourseworkScreen({ role, onDirtyChange }: { role: 'student' | 'lecturer'; onDirtyChange: (dirty: boolean) => void }) {
  const [section, setSection] = useState<Section>('assignments');
  const [page, setPage] = useState(1);
  const [tasks, setTasks] = useState<Page<CourseworkTask> | null>(null);
  const [grades, setGrades] = useState<Page<SubjectGrade> | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [task, setTask] = useState<CourseworkTask | null>(null);
  const [own, setOwn] = useState<CourseworkSubmission | null>(null);
  const [queue, setQueue] = useState<Page<CourseworkSubmission> | null>(null);
  const [queuePage, setQueuePage] = useState(1);
  const [textDraft, setTextDraft] = useState('');
  const [readyFile, setReadyFile] = useState<PrivateFileView | null>(null);
  const [removeExistingFile, setRemoveExistingFile] = useState(false);
  const [uploadDirty, setUploadDirty] = useState(false);
  const [draftDirty, setDraftDirty] = useState(false);
  const [uploadEpoch, setUploadEpoch] = useState(0);
  const [uncertain, setUncertain] = useState(false);
  const [refreshRequired, setRefreshRequired] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [openingFile, setOpeningFile] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const sequence = useRef(0);
  const fileTransfer = useRef<AbortController | null>(null);
  const saveInFlight = useRef(false);

  const dirty = role === 'student' && (draftDirty || uploadDirty || !!readyFile);
  useEffect(() => { onDirtyChange(dirty); return () => onDirtyChange(false); }, [dirty, onDirtyChange]);
  useEffect(() => () => fileTransfer.current?.abort(), []);

  useEffect(() => {
    let current = true;
    void Promise.resolve().then(() => { if (current) { setLoading(true); setError(null); setTasks(null); setGrades(null); } });
    const request = section === 'grades' ? courseworkService.grades(page) : courseworkService.tasks(section, page);
    void request.then(result => {
      if (!current) return;
      if (section === 'grades') setGrades(result as Page<SubjectGrade>); else setTasks(result as Page<CourseworkTask>);
    }).catch(cause => { if (current) setError(errorMessage(cause)); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [section, page]);

  useEffect(() => {
    if (!selectedId || role !== 'lecturer' || section === 'grades') return;
    let current = true;
    void Promise.resolve().then(() => { if (current) setQueue(null); });
    void courseworkService.queue(section, selectedId, queuePage).then(result => { if (current) setQueue(result); })
      .catch(cause => { if (current) setError(errorMessage(cause)); });
    return () => { current = false; };
  }, [selectedId, section, queuePage, role]);

  const refreshList = async () => {
    setLoading(true); setError(null);
    try { if (section === 'grades') setGrades(await courseworkService.grades(page)); else setTasks(await courseworkService.tasks(section, page)); }
    catch (cause) { setError(errorMessage(cause)); }
    finally { setLoading(false); }
  };

  const loadDetail = async (id: string, keepDraft = false): Promise<CourseworkSubmission | null> => {
    if (section === 'grades') return null;
    const token = ++sequence.current;
    setLoading(true); setError(null);
    try {
      const detail = await courseworkService.task(section, id);
      const submission = role === 'student' ? await courseworkService.ownSubmission(section, id) : null;
      if (token !== sequence.current) return null;
      setTask(detail); setOwn(submission); setSelectedId(id);
      if (!keepDraft) { setTextDraft(submission?.submissionText ?? ''); setReadyFile(null); setRemoveExistingFile(false); setDraftDirty(false); setUploadDirty(false); setUncertain(false); setRefreshRequired(false); setUploadEpoch(value => value + 1); }
      return submission;
    } catch (cause) { if (token === sequence.current) setError(errorMessage(cause)); return null; }
    finally { if (token === sequence.current) setLoading(false); }
  };

  const discardAnd = (action: () => void) => {
    if (!dirty) { action(); return; }
    Alert.alert('Discard unsaved work?', 'Your text and unattached file choice will be lost. A ready file is not a saved submission.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => { onDirtyChange(false); action(); } },
    ]);
  };

  const switchSection = (next: Section) => discardAnd(() => {
    sequence.current++; fileTransfer.current?.abort(); setSection(next); setPage(1); setSelectedId(null); setTask(null); setOwn(null); setQueue(null); setReadyFile(null); setUploadDirty(false); setDraftDirty(false); setUncertain(false); setRefreshRequired(false); setError(null); setNotice(null);
  });

  const back = () => discardAnd(() => {
    sequence.current++; fileTransfer.current?.abort(); setSelectedId(null); setTask(null); setOwn(null); setQueue(null); setReadyFile(null); setUploadDirty(false); setDraftDirty(false); setUncertain(false); setRefreshRequired(false); setError(null); setNotice(null); void refreshList();
  });

  const reconcile = async () => {
    if (!selectedId || section === 'grades') return;
    const before = own;
    setLoading(true); setError(null);
    try {
      const latestTask = await courseworkService.task(section, selectedId);
      const latest = await courseworkService.ownSubmission(section, selectedId);
      if (refreshRequired && !latest) throw new ApiError('The confirmed submission is not visible yet. Try refreshing again.', 'SERVER_ERROR');
      setTask(latestTask); setOwn(latest); setUncertain(false); setRefreshRequired(false);
      if (refreshRequired || latest && (!before || latest.version !== before.version)) {
        setTextDraft(latest?.submissionText ?? ''); setReadyFile(null); setRemoveExistingFile(false); setDraftDirty(false); setUploadDirty(false); setUploadEpoch(value => value + 1);
        setNotice('Current server submission loaded. Review it before making another change.');
      } else setNotice('Current server state loaded. You may review and deliberately submit again if still eligible.');
    } catch (cause) { setError(`Could not verify the current submission. ${errorMessage(cause)}`); }
    finally { setLoading(false); }
  };

  const save = async () => {
    if (!task || section === 'grades' || role !== 'student' || saving || saveInFlight.current || uncertain || refreshRequired) return;
    if (task.status !== 'published' || own?.submissionLocked) { setError('This task is closed or the submission is locked.'); return; }
    if (uploadDirty && !readyFile) { setError('Finish or cancel the selected file upload before saving coursework.'); return; }
    if (own && !dirty) { setError('Choose a new file or change your practical text before replacing your submission.'); return; }
    if (own && !readyFile && !removeExistingFile && textDraft.trim() === (own.submissionText ?? '').trim()) { setError('Choose a new file or change your practical text before replacing your submission.'); return; }
    const existingFiles = own?.fileIds ?? [];
    const hasFile = !!readyFile || (existingFiles.length > 0 && !removeExistingFile);
    if (section === 'assignments' && !readyFile) { setError('Upload and scan a new private file before submitting an assignment.'); return; }
    if (section === 'practicals' && !hasFile && !textDraft.trim()) { setError('Enter meaningful practical text or upload a private file.'); return; }
    if (textDraft.length > 50000) { setError('Practical text must be 50,000 characters or fewer.'); return; }
    const fileIds = readyFile ? [readyFile._id] : removeExistingFile ? [] : undefined;
    saveInFlight.current = true;
    setSaving(true); setError(null); setNotice(null);
    try {
      const receipt = await courseworkService.save(section, task._id, own, fileIds, section === 'practicals' ? textDraft : undefined);
      setOwn(receipt); setReadyFile(null); setRemoveExistingFile(false); setDraftDirty(false); setUploadDirty(false); setUploadEpoch(value => value + 1);
      setNotice(`Submission ${receipt.status} on the server. Refreshing saved work...`);
      try {
        const latest = await courseworkService.ownSubmission(section, task._id);
        if (latest) { setOwn(latest); setTextDraft(latest.submissionText ?? ''); }
        setNotice(`Submission ${receipt.status} on the server.`);
      } catch { setRefreshRequired(true); setError('Save was confirmed, but the latest submission could not be reloaded. Refresh before changing it again.'); }
    } catch (cause) {
      if (cause instanceof ApiError && ['NETWORK_ERROR', 'TIMEOUT', 'CONFLICT', 'SERVER_ERROR'].includes(cause.code)) {
        setUncertain(true);
        setError(`Submission outcome is unconfirmed. Refresh saved work before retrying. ${errorMessage(cause)}`);
      } else setError(errorMessage(cause));
    } finally { saveInFlight.current = false; setSaving(false); }
  };

  const openAttachment = async (id: string) => {
    const controller = new AbortController(); fileTransfer.current = controller; setOpeningFile(id); setError(null);
    try { await privateFileService.preview(id, controller.signal); }
    catch (cause) { if (!controller.signal.aborted) setError(errorMessage(cause)); }
    finally { if (fileTransfer.current === controller) fileTransfer.current = null; setOpeningFile(null); }
  };

  const labels: Section[] = role === 'student' ? ['assignments', 'practicals', 'grades'] : ['assignments', 'practicals'];
  return <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.heading}>Coursework</Text>
      <View style={styles.sections}>{labels.map(name => <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: section === name }} onPress={() => switchSection(name)} style={[styles.section, section === name && styles.sectionActive]}><Text style={section === name ? styles.sectionTextActive : styles.sectionText}>{name === 'practicals' ? 'Practicals' : name === 'grades' ? 'Subject grades' : 'Assignments'}</Text></Pressable>)}</View>
      {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {notice && <Text style={styles.notice}>{notice}</Text>}
      {selectedId && section !== 'grades' ? <>
        <AppButton label="Back to tasks" variant="secondary" onPress={back} />
        {loading && !task && <Text style={styles.muted}>Loading task...</Text>}
        {task && <>
          <TaskCard task={task} />
          {role === 'student' ? <>
            <View style={styles.card}>
              <Text style={styles.title}>My submission</Text>
              {!own && <Text style={styles.muted}>No saved submission for this task.</Text>}
              {own && <SubmissionDetails submission={own} onOpenFile={openAttachment} openingFile={openingFile} />}
              {own?.submissionLocked && <Text style={styles.muted}>Assessment is in progress or released. This submission cannot be replaced.</Text>}
              {(uncertain || refreshRequired) && <><Text style={styles.muted}>{uncertain ? 'The last save is unconfirmed. No automatic retry will be sent.' : 'The last save was confirmed. Reload current server state before editing again.'}</Text><AppButton label="Refresh saved submission" onPress={() => void reconcile()} loading={loading} /></>}
            </View>
            {task.status === 'published' && !own?.submissionLocked && !uncertain && !refreshRequired && <>
              <Text style={styles.title}>{own ? 'Replace unassessed work' : 'Submit work'}</Text>
              <PrivateFileUpload key={`${section}:${task._id}:${uploadEpoch}`} purpose={submissionKind(section)} taskId={task._id} onReady={file => { setReadyFile(file); setDraftDirty(true); }} onClear={() => { setReadyFile(null); setDraftDirty(true); }} onDirtyChange={setUploadDirty} />
              {section === 'practicals' && <View style={styles.card}><Text style={styles.title}>Practical text</Text><TextInput style={styles.textInput} multiline textAlignVertical="top" value={textDraft} maxLength={50000} onChangeText={value => { setTextDraft(value); setDraftDirty(true); }} placeholder="Describe your practical work" accessibilityLabel="Practical submission text" /><Text style={styles.muted}>{textDraft.length} / 50,000 characters</Text>{!!own?.fileIds?.length && !readyFile && <AppButton label={removeExistingFile ? 'Keep existing attachment' : 'Remove existing attachment'} variant="secondary" onPress={() => { setRemoveExistingFile(value => !value); setDraftDirty(true); }} />}</View>}
              <View style={styles.card}><Text style={styles.muted}>A scanned file is still unattached. Saving the submission links it to this task. The server decides whether late or replacement work is allowed.</Text><AppButton label={own ? 'Replace submission' : 'Submit coursework'} onPress={() => Alert.alert(own ? 'Replace submission?' : 'Submit coursework?', 'Save this work to the server?', [{ text: 'Review', style: 'cancel' }, { text: 'Save', onPress: () => void save() }])} loading={saving} /></View>
            </>}
            {task.status !== 'published' && <Text style={styles.muted}>This task is closed for new submissions.</Text>}
          </> : <LecturerQueue queue={queue} page={queuePage} onPage={setQueuePage} onOpenFile={openAttachment} openingFile={openingFile} />}
        </>}
      </> : section === 'grades' ? <>
        {loading && <Text style={styles.muted}>Loading subject grades...</Text>}
        {grades?.rows.length === 0 && <Text style={styles.muted}>No released subject grades.</Text>}
        {grades?.rows.map(grade => <View key={grade._id} style={styles.card}><Text style={styles.title}>{taskSubject(grade.subjectId)}</Text><Text style={styles.body}>Subject grade: {grade.resultUnavailable ? 'Unavailable' : typeof grade.marks === 'number' ? `${grade.marks} / 100` : 'Not available'}</Text>{!!grade.grade && <Text style={styles.body}>Grade: {grade.grade}</Text>}{!!grade.feedback && <Text style={styles.body}>Feedback: {grade.feedback}</Text>}</View>)}
        <AppButton label="Refresh subject grades" variant="secondary" onPress={() => void refreshList()} loading={loading} />
        {!!grades && grades.pages > 1 && <PageButtons page={grades.page} pages={grades.pages} onPage={setPage} />}
      </> : <>
        {loading && <Text style={styles.muted}>Loading tasks...</Text>}
        {tasks?.rows.length === 0 && <Text style={styles.muted}>No tasks available.</Text>}
        {tasks?.rows.map(item => <View key={item._id} style={styles.card}><TaskCard task={item} /><AppButton label="View task" variant="secondary" onPress={() => void loadDetail(item._id)} /></View>)}
        <AppButton label="Refresh tasks" variant="secondary" onPress={() => void refreshList()} loading={loading} />
        {!!tasks && tasks.pages > 1 && <PageButtons page={tasks.page} pages={tasks.pages} onPage={setPage} />}
      </>}
      {openingFile && <AppButton label="Cancel file download" variant="secondary" onPress={() => fileTransfer.current?.abort()} />}
    </ScrollView>
  </KeyboardAvoidingView>;
}

function TaskCard({ task }: { task: CourseworkTask }) {
  return <View style={styles.inner}><Text style={styles.title}>{task.title}</Text><Text style={styles.muted}>{taskSubject(task.subjectId)} · {task.status}</Text>{task.dueDate && <Text style={styles.muted}>Due {new Date(task.dueDate).toLocaleString()} (device time)</Text>}{!!task.description && <Text style={styles.body}>{task.description}</Text>}{!!task.instructions && <Text style={styles.body}>Instructions: {task.instructions}</Text>}<Text style={styles.muted}>Maximum marks: {task.totalMarks}</Text></View>;
}

function SubmissionDetails({ submission, onOpenFile, openingFile }: { submission: CourseworkSubmission; onOpenFile: (id: string) => void; openingFile: string | null }) {
  return <View style={styles.inner}><Text style={styles.body}>Status: {submission.status}</Text>{submission.submittedAt && <Text style={styles.muted}>Submitted {new Date(submission.submittedAt).toLocaleString()} (device time)</Text>}{!!submission.submissionText && <Text style={styles.body}>Text: {submission.submissionText}</Text>}{submission.fileIds?.map((id, index) => <AppButton key={id} label={`Open attached file ${index + 1}`} variant="secondary" onPress={() => onOpenFile(id)} loading={openingFile === id} disabled={openingFile !== null} />)}{submission.status === 'graded' ? <><Text style={styles.body}>Task result: {submission.resultUnavailable ? 'Unavailable' : typeof submission.marks === 'number' ? String(submission.marks) : 'Not available'}</Text>{!!submission.feedback && <Text style={styles.body}>Feedback: {submission.feedback}</Text>}</> : <Text style={styles.muted}>Task result has not been released.</Text>}</View>;
}

function LecturerQueue({ queue, page, onPage, onOpenFile, openingFile }: { queue: Page<CourseworkSubmission> | null; page: number; onPage: (page: number) => void; onOpenFile: (id: string) => void; openingFile: string | null }) {
  return <View style={styles.card}><Text style={styles.title}>Student submissions</Text><Text style={styles.muted}>Open Teaching work in Study to save assessment drafts and release results.</Text>{!queue && <Text style={styles.muted}>Loading submissions...</Text>}{queue?.rows.length === 0 && <Text style={styles.muted}>No submissions for this task.</Text>}{queue?.rows.map(item => <View key={item._id} style={styles.member}><Text style={styles.title}>{item.studentName || 'Student'}</Text><SubmissionDetails submission={item} onOpenFile={onOpenFile} openingFile={openingFile} /></View>)}{!!queue && queue.pages > 1 && <PageButtons page={queue.page} pages={queue.pages} onPage={onPage} />}</View>;
}

function PageButtons({ page, pages, onPage }: { page: number; pages: number; onPage: (page: number) => void }) {
  return <View style={styles.pages}><AppButton label="Previous" variant="secondary" disabled={page <= 1} onPress={() => onPage(page - 1)} /><Text style={styles.muted}>{page} / {pages}</Text><AppButton label="Next" variant="secondary" disabled={page >= pages} onPress={() => onPage(page + 1)} /></View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.background }, content: { padding: spacing.md, paddingBottom: 100, gap: spacing.md },
  heading: { color: palette.text, fontSize: 27, fontWeight: '800' }, title: { color: palette.text, fontSize: 16, fontWeight: '800' },
  body: { color: palette.text, fontSize: 14, lineHeight: 21 }, muted: { color: palette.textMuted, fontSize: 13, lineHeight: 19 },
  error: { color: palette.error, fontSize: 13, lineHeight: 19 }, notice: { color: palette.success, fontSize: 13, lineHeight: 19 },
  card: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  inner: { gap: spacing.sm }, member: { borderTopWidth: 1, borderTopColor: palette.border, paddingTop: spacing.sm, gap: spacing.sm },
  sections: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, section: { borderWidth: 1, borderColor: palette.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }, sectionActive: { backgroundColor: palette.primary, borderColor: palette.primary },
  sectionText: { color: palette.text, fontSize: 13, fontWeight: '700' }, sectionTextActive: { color: palette.white, fontSize: 13, fontWeight: '700' },
  textInput: { minHeight: 120, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.border, borderRadius: radius.sm, padding: spacing.sm, color: palette.text, fontSize: 14 },
  pages: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
});
