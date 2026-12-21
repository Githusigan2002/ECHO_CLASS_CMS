import { useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ApiError } from '@/api/client';
import { isWriteOutcomeUncertain } from '@/api/writeOutcome';
import { PrivateFileUpload } from '@/components/PrivateFileUpload';
import { AppButton, FormField } from '@/components/ui';
import { Allocation, attendanceService, refName } from '@/services/attendanceService';
import { CourseworkSubmission, CourseworkTask, Page, TaskKind, courseworkService } from '@/services/courseworkService';
import { PrivateFileView } from '@/services/privateFileService';
import { LearningResource, resourceService } from '@/services/resourceService';
import { palette, radius, spacing } from '@/theme/tokens';

type Area = 'tasks' | 'assessment' | 'resources';
const id = (value: Allocation['classId']) => typeof value === 'string' ? value : value?._id ?? '';
const errorText = (value: unknown) => value instanceof Error ? value.message : 'The request could not be completed.';
const validDue = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(new Date(value).getTime()) && new Date(value).toISOString().slice(0, 10) === value;

export function LecturerWorkScreen({ onDirtyChange }: { onDirtyChange: (dirty: boolean) => void }) {
  const [area, setArea] = useState<Area>('tasks');
  const [allocationPage, setAllocationPage] = useState(1);
  const [allocations, setAllocations] = useState<Awaited<ReturnType<typeof attendanceService.allocations>> | null>(null);
  const [allocation, setAllocation] = useState<Allocation | null>(null);
  const [kind, setKind] = useState<TaskKind>('assignments');
  const [taskPage, setTaskPage] = useState(1);
  const [tasks, setTasks] = useState<Page<CourseworkTask> | null>(null);
  const [selectedTask, setSelectedTask] = useState<CourseworkTask | null>(null);
  const [queuePage, setQueuePage] = useState(1);
  const [queue, setQueue] = useState<Page<CourseworkSubmission> | null>(null);
  const [selectedSubmission, setSelectedSubmission] = useState<CourseworkSubmission | null>(null);
  const [resourcePage, setResourcePage] = useState(1);
  const [resources, setResources] = useState<Awaited<ReturnType<typeof resourceService.list>> | null>(null);
  const [createdResource, setCreatedResource] = useState<LearningResource | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [totalMarks, setTotalMarks] = useState('100');
  const [externalUrl, setExternalUrl] = useState('');
  const [readyFile, setReadyFile] = useState<PrivateFileView | null>(null);
  const [uploadDirty, setUploadDirty] = useState(false);
  const [uploadEpoch, setUploadEpoch] = useState(0);
  const [marks, setMarks] = useState('');
  const [feedback, setFeedback] = useState('');
  const [reason, setReason] = useState('');
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inFlight = useRef(false);

  useEffect(() => { onDirtyChange(dirty || uploadDirty || !!readyFile); return () => onDirtyChange(false); }, [dirty, uploadDirty, readyFile, onDirtyChange]);
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => { if (active) setAllocations(null); });
    void attendanceService.allocations(allocationPage).then(result => { if (active) setAllocations(result); }).catch(reason => { if (active) setError(errorText(reason)); });
    return () => { active = false; };
  }, [allocationPage]);
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => { if (active) { setTasks(null); setSelectedTask(null); setQueue(null); setSelectedSubmission(null); } });
    void courseworkService.tasks(kind, taskPage).then(result => { if (active) setTasks(result); }).catch(reason => { if (active) setError(errorText(reason)); });
    return () => { active = false; };
  }, [kind, taskPage]);
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => { if (active) setResources(null); });
    void resourceService.list(resourcePage).then(result => { if (active) setResources(result); }).catch(reason => { if (active) setError(errorText(reason)); });
    return () => { active = false; };
  }, [resourcePage]);
  const selectedTaskId = selectedTask?._id;
  useEffect(() => {
    if (!selectedTaskId || area !== 'assessment') return;
    let active = true;
    void Promise.resolve().then(() => { if (active) setQueue(null); });
    void courseworkService.queue(kind, selectedTaskId, queuePage).then(result => { if (active) setQueue(result); }).catch(reason => { if (active) setError(errorText(reason)); });
    return () => { active = false; };
  }, [selectedTaskId, queuePage, kind, area]);

  const resetForm = () => { setTitle(''); setDescription(''); setInstructions(''); setDueDate(''); setTotalMarks('100'); setExternalUrl(''); setReadyFile(null); setUploadDirty(false); setUploadEpoch(value => value + 1); setDirty(false); };
  const changeArea = (next: Area) => {
    if (next === area) return;
    const move = () => { resetForm(); setSelectedTask(null); setSelectedSubmission(null); setArea(next); setError(null); setNotice(null); };
    if (!dirty && !uploadDirty && !readyFile) { move(); return; }
    Alert.alert('Discard unsaved work?', 'Text and unattached private files will be lost.', [{ text: 'Keep editing', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: move }]);
  };
  const changeAllocation = (next: Allocation) => {
    if (allocation?._id === next._id) return;
    if (dirty || uploadDirty || readyFile) { setError('Discard or save current work before changing the teaching target.'); return; }
    setAllocation(next); setCreatedResource(null); setError(null);
  };
  const run = async (work: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError(null); setNotice(null);
    try { await work(); }
    catch (reason) { setError(errorText(reason)); if (isWriteOutcomeUncertain(reason)) setNotice('The outcome may be uncertain. Refresh the server record before repeating an action.'); }
    finally { inFlight.current = false; setBusy(false); }
  };
  const createTask = () => void run(async () => {
    if (!allocation || !id(allocation.classId) || !id(allocation.subjectId)) throw new Error('Choose an assigned class and subject.');
    const maximum = Number(totalMarks);
    if (!title.trim() || title.length > 300 || !validDue(dueDate) || !Number.isFinite(maximum) || maximum <= 0 || maximum > 1000000) throw new Error('Enter a title, valid due date (YYYY-MM-DD), and positive maximum marks.');
    const created = await courseworkService.createTask(kind, { classId: id(allocation.classId), subjectId: id(allocation.subjectId), title: title.trim(), description: description.trim(), ...(kind === 'practicals' ? { instructions: instructions.trim() } : {}), dueDate, totalMarks: maximum });
    resetForm(); setSelectedTask(created); setNotice('Draft saved on the server. Publish it separately when ready.');
    setTasks(await courseworkService.tasks(kind, taskPage));
  });
  const changeTask = (status: 'published' | 'closed') => void run(async () => {
    if (!selectedTask) return;
    const changed = await courseworkService.changeTaskState(kind, selectedTask, status);
    setSelectedTask(changed); setTasks(await courseworkService.tasks(kind, taskPage)); setNotice(`Task ${status} on the server.`);
  });
  const openTask = (task: CourseworkTask) => void run(async () => { setSelectedTask(await courseworkService.task(kind, task._id)); setQueuePage(1); setSelectedSubmission(null); });
  const openSubmission = (submission: CourseworkSubmission) => void run(async () => {
    const fresh = await courseworkService.queue(kind, selectedTask!._id, queuePage);
    const current = fresh.rows.find(row => row._id === submission._id);
    if (!current) throw new Error('The submission is no longer in this queue.');
    setQueue(fresh); setSelectedSubmission(current); setMarks(String(current.draftAssessment?.marks ?? (current.status === 'graded' ? current.marks ?? '' : '')));
    setFeedback(current.draftAssessment?.feedback ?? (current.status === 'graded' ? current.feedback ?? '' : '')); setReason(current.draftAssessment?.reason ?? ''); setDirty(false);
  });
  const saveAssessment = (action: 'draft' | 'release') => void run(async () => {
    if (!selectedSubmission || !selectedTask) return;
    const maximum = selectedTask.totalMarks;
    const value = Number(marks);
    if (action === 'draft' && (!marks.trim() || !Number.isFinite(value) || value < 0 || value > maximum || feedback.length > 10000)) throw new Error(`Enter a mark from 0 to ${maximum} and feedback of at most 10,000 characters.`);
    if (selectedSubmission.status === 'graded' && reason.trim().length < 5) throw new Error('A correction requires a reason of at least five characters.');
    if (action === 'release' && !selectedSubmission.draftAssessment) throw new Error('Save a draft assessment first.');
    const updated = await courseworkService.assess(kind, selectedSubmission, action === 'draft' ? { action, marks: value, feedback: feedback.trim(), reason: reason.trim() } : { action, reason: reason.trim() });
    setSelectedSubmission(updated); setDirty(false); setNotice(action === 'draft' ? 'Private assessment draft saved.' : 'Result explicitly released to the student.');
    setQueue(await courseworkService.queue(kind, selectedTask._id, queuePage));
  });
  const createResource = () => void run(async () => {
    if (!allocation || !id(allocation.classId) || !id(allocation.subjectId)) throw new Error('Choose an assigned class and subject.');
    if (!title.trim() || title.length > 300 || (!readyFile && !externalUrl.trim()) || uploadDirty && !readyFile) throw new Error('Enter a title and a scanned file or public link. Finish any upload first.');
    if (externalUrl.trim()) { const url = new URL(externalUrl.trim()); if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error('Enter a public HTTP or HTTPS link without credentials.'); }
    const created = await resourceService.create({ classId: id(allocation.classId), subjectId: id(allocation.subjectId), title: title.trim(), description: description.trim(), resourceType: readyFile ? 'document' : 'link', fileIds: readyFile ? [readyFile._id] : [], ...(externalUrl.trim() ? { externalUrl: externalUrl.trim() } : {}) });
    resetForm(); setCreatedResource(created); setNotice('Private resource draft saved. Publish it separately when ready.');
    setResources(await resourceService.list(resourcePage));
  });
  const publishResource = () => void run(async () => {
    if (!createdResource) return;
    const fresh = await resourceService.detail(createdResource._id);
    if (fresh.version !== createdResource.version) throw new ApiError('The resource changed. Refresh before publishing.', 'CONFLICT');
    const published = await resourceService.publish(fresh); setCreatedResource(published); setNotice('Resource published to its assigned class.');
    setResources(await resourceService.list(resourcePage));
  });

  return <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Text style={styles.heading}>Teaching work</Text>
    <Text style={styles.muted}>Create within your active teaching allocation. Drafts stay private until you publish or release them.</Text>
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}{notice && <Text style={styles.notice}>{notice}</Text>}
    <View style={styles.row}><AppButton label="Tasks" variant={area === 'tasks' ? 'primary' : 'secondary'} onPress={() => changeArea('tasks')} /><AppButton label="Assess" variant={area === 'assessment' ? 'primary' : 'secondary'} onPress={() => changeArea('assessment')} /><AppButton label="Materials" variant={area === 'resources' ? 'primary' : 'secondary'} onPress={() => changeArea('resources')} /></View>
    {(area === 'tasks' || area === 'resources') && <View style={styles.card}><Text style={styles.title}>Assigned class and subject</Text>
      {allocations?.rows.map(item => <AppButton key={item._id} label={`${refName(item.classId, 'Class')} · ${refName(item.subjectId, 'Subject')}${allocation?._id === item._id ? ' (selected)' : ''}`} variant={allocation?._id === item._id ? 'primary' : 'secondary'} onPress={() => changeAllocation(item)} />)}
      {!allocations && <Text style={styles.muted}>Loading assignments…</Text>}{allocations?.rows.length === 0 && <Text style={styles.muted}>No active teaching allocations.</Text>}
      {!!allocations && allocations.pages > 1 && <View style={styles.row}><AppButton label="Previous classes" variant="secondary" disabled={allocationPage <= 1} onPress={() => setAllocationPage(value => value - 1)} /><Text>{allocationPage}/{allocations.pages}</Text><AppButton label="Next classes" variant="secondary" disabled={allocationPage >= allocations.pages} onPress={() => setAllocationPage(value => value + 1)} /></View>}
    </View>}
    {(area === 'tasks' || area === 'assessment') && <View style={styles.row}><AppButton label="Assignments" variant={kind === 'assignments' ? 'primary' : 'secondary'} onPress={() => { if (!dirty) { setKind('assignments'); setTaskPage(1); } }} /><AppButton label="Practicals" variant={kind === 'practicals' ? 'primary' : 'secondary'} onPress={() => { if (!dirty) { setKind('practicals'); setTaskPage(1); } }} /></View>}
    {area === 'tasks' && <View style={styles.card}><Text style={styles.title}>New {kind === 'assignments' ? 'assignment' : 'practical'} draft</Text>
      <FormField label="Title" value={title} maxLength={300} onChangeText={value => { setTitle(value); setDirty(true); }} />
      <FormField label="Description" value={description} multiline onChangeText={value => { setDescription(value); setDirty(true); }} />
      {kind === 'practicals' && <FormField label="Instructions" value={instructions} multiline onChangeText={value => { setInstructions(value); setDirty(true); }} />}
      <FormField label="Due date (YYYY-MM-DD)" value={dueDate} maxLength={10} onChangeText={value => { setDueDate(value); setDirty(true); }} />
      <FormField label="Maximum marks" value={totalMarks} keyboardType="numeric" onChangeText={value => { setTotalMarks(value); setDirty(true); }} />
      <AppButton label="Save task draft" onPress={createTask} loading={busy} disabled={!allocation} />
    </View>}
    {(area === 'tasks' || area === 'assessment') && <View style={styles.card}><Text style={styles.title}>Scoped tasks</Text>
      {tasks?.rows.map(task => <View key={task._id} style={styles.member}><Text style={styles.title}>{task.title}</Text><Text style={styles.muted}>{task.status} · {task.totalMarks} marks</Text><AppButton label="Open task" variant="secondary" onPress={() => openTask(task)} /></View>)}
      {tasks?.rows.length === 0 && <Text style={styles.muted}>No tasks on this page.</Text>}
      {!!tasks && tasks.pages > 1 && <View style={styles.row}><AppButton label="Previous tasks" variant="secondary" disabled={taskPage <= 1} onPress={() => setTaskPage(value => value - 1)} /><Text>{taskPage}/{tasks.pages}</Text><AppButton label="Next tasks" variant="secondary" disabled={taskPage >= tasks.pages} onPress={() => setTaskPage(value => value + 1)} /></View>}
      <AppButton label="Refresh tasks" variant="secondary" onPress={() => void run(async () => { setTasks(await courseworkService.tasks(kind, taskPage)); setSelectedTask(null); })} disabled={busy} />
    </View>}
    {area === 'tasks' && selectedTask && <View style={styles.card}><Text style={styles.title}>{selectedTask.title}</Text><Text style={styles.muted}>State: {selectedTask.status} · version {selectedTask.version}</Text>
      {selectedTask.status === 'draft' && <AppButton label="Publish task" onPress={() => Alert.alert('Publish task?', 'Students will be able to see this task.', [{ text: 'Review', style: 'cancel' }, { text: 'Publish', onPress: () => changeTask('published') }])} disabled={busy} />}
      {selectedTask.status === 'published' && <AppButton label="Close task" variant="secondary" onPress={() => Alert.alert('Close task?', 'New submissions will stop.', [{ text: 'Review', style: 'cancel' }, { text: 'Close', onPress: () => changeTask('closed') }])} disabled={busy} />}
    </View>}
    {area === 'assessment' && selectedTask && <View style={styles.card}><Text style={styles.title}>Student submissions: {selectedTask.title}</Text>
      {queue?.rows.map(item => <View key={item._id} style={styles.member}><Text style={styles.title}>{item.studentName || 'Student'}</Text><Text style={styles.muted}>{item.status} · {item.draftAssessment ? 'private draft exists' : 'no draft assessment'}</Text><AppButton label="Assess submission" variant="secondary" onPress={() => openSubmission(item)} /></View>)}
      {queue?.rows.length === 0 && <Text style={styles.muted}>No submissions on this page.</Text>}
      {!!queue && queue.pages > 1 && <View style={styles.row}><AppButton label="Previous submissions" variant="secondary" disabled={queuePage <= 1} onPress={() => setQueuePage(value => value - 1)} /><Text>{queuePage}/{queue.pages}</Text><AppButton label="Next submissions" variant="secondary" disabled={queuePage >= queue.pages} onPress={() => setQueuePage(value => value + 1)} /></View>}
      <AppButton label="Refresh submissions" variant="secondary" onPress={() => void run(async () => { setQueue(await courseworkService.queue(kind, selectedTask._id, queuePage)); setSelectedSubmission(null); })} />
    </View>}
    {area === 'assessment' && selectedSubmission && selectedTask && <View style={styles.card}><Text style={styles.title}>{selectedSubmission.studentName || 'Student'} assessment</Text>
      <Text style={styles.muted}>Result state: {selectedSubmission.status}. Draft values are private until explicit release.</Text>
      <FormField label="Marks" keyboardType="numeric" value={marks} onChangeText={value => { setMarks(value); setDirty(true); }} />
      <Text style={styles.label}>Feedback</Text><TextInput accessibilityLabel="Assessment feedback" multiline textAlignVertical="top" style={styles.textInput} value={feedback} maxLength={10000} onChangeText={value => { setFeedback(value); setDirty(true); }} />
      <FormField label="Correction reason (required for released results)" value={reason} maxLength={1000} onChangeText={value => { setReason(value); setDirty(true); }} />
      <AppButton label="Save private draft" onPress={() => saveAssessment('draft')} loading={busy} />
      <AppButton label="Release saved draft" onPress={() => Alert.alert('Release assessment?', 'The student will see the saved draft result. Unsaved fields on this screen will not be released.', [{ text: 'Review', style: 'cancel' }, { text: 'Release', onPress: () => saveAssessment('release') }])} disabled={dirty || !selectedSubmission.draftAssessment || busy} />
    </View>}
    {area === 'resources' && <View style={styles.card}><Text style={styles.title}>New learning resource draft</Text>
      <FormField label="Title" value={title} maxLength={300} onChangeText={value => { setTitle(value); setDirty(true); }} />
      <FormField label="Description" value={description} multiline onChangeText={value => { setDescription(value); setDirty(true); }} />
      <FormField label="Public link (optional)" value={externalUrl} autoCapitalize="none" onChangeText={value => { setExternalUrl(value); setDirty(true); }} />
      {!!allocation && <PrivateFileUpload key={uploadEpoch} purpose="resources" resourceContext={{ classId: id(allocation.classId), subjectId: id(allocation.subjectId) }} onReady={file => setReadyFile(file)} onClear={() => setReadyFile(null)} onDirtyChange={setUploadDirty} />}
      <AppButton label="Save resource draft" onPress={createResource} loading={busy} disabled={!allocation || uploadDirty && !readyFile} />
      {createdResource && <AppButton label="Publish saved resource" onPress={() => Alert.alert('Publish resource?', 'Students in the assigned class will see this resource.', [{ text: 'Review', style: 'cancel' }, { text: 'Publish', onPress: publishResource }])} disabled={busy || createdResource.isPublished} />}
    </View>}
    {area === 'resources' && <View style={styles.card}><Text style={styles.title}>Scoped resources</Text>
      {resources?.rows.map(resource => <View key={resource._id} style={styles.member}><Text style={styles.title}>{resource.title}</Text><Text style={styles.muted}>{resource.isPublished ? 'Published' : 'Draft'}</Text><AppButton label="Open resource" variant="secondary" onPress={() => void run(async () => setCreatedResource(await resourceService.detail(resource._id)))} /></View>)}
      {resources?.rows.length === 0 && <Text style={styles.muted}>No resources on this page.</Text>}
      {!!resources && resources.pages > 1 && <View style={styles.row}><AppButton label="Previous resources" variant="secondary" disabled={resourcePage <= 1} onPress={() => setResourcePage(value => value - 1)} /><Text>{resourcePage}/{resources.pages}</Text><AppButton label="Next resources" variant="secondary" disabled={resourcePage >= resources.pages} onPress={() => setResourcePage(value => value + 1)} /></View>}
    </View>}
  </ScrollView>;
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: palette.background }, content: { padding: spacing.md, paddingBottom: 100, gap: spacing.md }, heading: { color: palette.text, fontSize: 27, fontWeight: '800' }, card: { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm }, title: { color: palette.text, fontSize: 16, fontWeight: '700' }, label: { color: palette.text, fontSize: 14, fontWeight: '700' }, muted: { color: palette.textMuted, fontSize: 13, lineHeight: 19 }, error: { color: palette.error, fontSize: 13, lineHeight: 19 }, notice: { color: palette.primary, fontSize: 13, lineHeight: 19 }, row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm }, member: { borderTopWidth: 1, borderTopColor: palette.border, paddingTop: spacing.sm, gap: spacing.sm }, textInput: { minHeight: 100, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.border, borderRadius: radius.sm, padding: spacing.sm, color: palette.text } });
