import { useEffect, useState } from 'react';
import { AppState, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ApiError } from '@/api/client';
import { AppButton } from '@/components/ui';
import { FeedbackPage, FeedbackPeriod, FeedbackScores, FinalRatings, feedbackService } from '@/services/feedbackService';
import { palette, radius, spacing } from '@/theme/tokens';

const blankScores = (): FeedbackScores => ({ rating: 0, teachingQuality: 0, communication: 0, comments: '' });
type Stage = 'list' | 'edit' | 'review' | 'uncertain' | 'accepted';

export function FeedbackScreen({ role }: { role: 'student' | 'lecturer' }) {
  const [page, setPage] = useState(1);
  const [loadedPage, setLoadedPage] = useState<number | null>(null);
  const [periods, setPeriods] = useState<FeedbackPage | null>(null);
  const [selected, setSelected] = useState<FeedbackPeriod | null>(null);
  const [stage, setStage] = useState<Stage>('list');
  const [scores, setScores] = useState<FeedbackScores>(blankScores);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aggregate, setAggregate] = useState<FinalRatings | null>(null);
  const [aggregateLoaded, setAggregateLoaded] = useState(false);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') {
        setScores(blankScores());
        if (stage === 'edit' || stage === 'review') { setSelected(null); setStage('list'); }
      }
    });
    return () => subscription.remove();
  }, [stage]);

  useEffect(() => {
    let current = true;
    void Promise.resolve().then(() => { if (current) { setLoading(true); setError(null); setLoadedPage(null); } });
    void feedbackService.periods(page).then(result => {
      if (!current) return;
      setPeriods(result);
      setLoadedPage(page);
    }).catch(reason => {
      if (current) setError(reason instanceof Error ? reason.message : 'Could not load feedback periods.');
    }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [page, role]);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await feedbackService.periods(page);
      setPeriods(result);
      setLoadedPage(page);
      if (stage === 'uncertain' && selected) {
        const current = result.rows.find(row => row._id === selected._id);
        if (current?.submitted) { setStage('accepted'); setScores(blankScores()); }
        else if (current) { setSelected(current); setStage('edit'); setError('No participation is recorded. Review your response and submit again only if you choose.'); }
        else setError('This period is no longer listed. Submission status is unconfirmed; contact your university before trying again.');
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not refresh feedback periods.'); }
    finally { setLoading(false); }
  };

  const open = async (period: FeedbackPeriod) => {
    setSelected(period);
    setError(null);
    if (role === 'student') { setScores(blankScores()); setStage(period.submitted ? 'accepted' : 'edit'); return; }
    setAggregate(null);
    setAggregateLoaded(false);
    setLoading(true);
    try { setAggregate(await feedbackService.aggregate(period._id)); setAggregateLoaded(true); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not load final ratings.'); }
    finally { setLoading(false); }
  };

  const close = () => { setSelected(null); setScores(blankScores()); setStage('list'); setAggregate(null); setAggregateLoaded(false); setError(null); };

  const review = () => {
    if ([scores.rating, scores.teachingQuality, scores.communication].some(value => !Number.isInteger(value) || value < 1 || value > 5)) {
      setError('Choose a rating from 1 to 5 for each question.'); return;
    }
    if (scores.comments.length > 2000) { setError('Comments must be 2,000 characters or fewer.'); return; }
    setError(null);
    setStage('review');
  };

  const submit = async () => {
    if (!selected || sending) return;
    setSending(true);
    setError(null);
    try {
      await feedbackService.submit(selected._id, scores);
      setStage('accepted');
      setScores(blankScores());
      void refreshAfterAccepted();
    } catch (reason) {
      if (reason instanceof ApiError && ['NETWORK_ERROR', 'TIMEOUT', 'CONFLICT', 'SERVER_ERROR'].includes(reason.code)) {
        setStage('uncertain');
        setError('Submission status is unconfirmed. Refresh participation before deciding whether to retry.');
      } else setError(reason instanceof Error ? reason.message : 'Feedback could not be submitted.');
    } finally { setSending(false); }
  };

  const refreshAfterAccepted = async () => {
    try { const result = await feedbackService.periods(page); setPeriods(result); setLoadedPage(page); }
    catch { /* A confirmed receipt remains confirmed even if refreshing the list fails. */ }
  };

  const visible = loadedPage === page ? periods : null;
  return <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.heading}>{role === 'student' ? 'Teaching feedback' : 'Final feedback'}</Text>
      <Text style={styles.body}>{role === 'student' ? 'Eligible open periods are listed here. Your response cannot be edited or retrieved after submission.' : 'Only approved final ratings are shown. Individual responses, comments and response counts are unavailable.'}</Text>
      {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {selected && <View style={styles.card}>
        <Text style={styles.cardTitle}>{selected.subjectName}</Text>
        <Text style={styles.body}>{selected.lecturerName} · {selected.label}</Text>
        <Text style={styles.muted}>Academic year {selected.academicYear} · Semester {selected.semester}</Text>
        <Text style={styles.muted}>Closes {new Date(selected.closesAt).toLocaleString()} (device time)</Text>
        <AppButton label="Back to periods" variant="secondary" onPress={close} />
      </View>}
      {role === 'student' && selected && stage === 'accepted' && <View style={styles.card}><Text style={styles.cardTitle}>Participation recorded</Text><Text style={styles.body}>You have submitted feedback for this period. Your response cannot be viewed or submitted again.</Text></View>}
      {role === 'student' && selected && stage === 'uncertain' && <View style={styles.card}><Text style={styles.cardTitle}>Check participation</Text><Text style={styles.body}>A connection problem or conflict left the outcome unclear. Your response has not been sent again automatically.</Text><AppButton label="Refresh participation" onPress={() => void refresh()} loading={loading} /></View>}
      {role === 'student' && selected && (stage === 'edit' || stage === 'review') && <View style={styles.card}>
        <Text style={styles.cardTitle}>{stage === 'review' ? 'Review before submitting' : 'Your feedback'}</Text>
        <Text style={styles.body}>Only university moderators can see your optional comment. Lecturers receive final aggregate ratings only when the period is closed, moderation is complete and at least five responses are approved. Application-level anonymity cannot prevent privileged server or database observation. Do not include identifying details in your comment.</Text>
        <Text style={styles.muted}>The draft is discarded when you leave this screen or background the app.</Text>
        <Rating label="Overall rating" value={scores.rating} disabled={stage === 'review'} onChange={value => setScores(current => ({ ...current, rating: value }))} />
        <Rating label="Teaching quality" value={scores.teachingQuality} disabled={stage === 'review'} onChange={value => setScores(current => ({ ...current, teachingQuality: value }))} />
        <Rating label="Communication" value={scores.communication} disabled={stage === 'review'} onChange={value => setScores(current => ({ ...current, communication: value }))} />
        <Text style={styles.label}>Optional comment for moderators</Text>
        {stage === 'review' ? <Text style={styles.body}>{scores.comments.trim() || 'No comment'}</Text> : <TextInput style={styles.input} multiline value={scores.comments} onChangeText={comments => setScores(current => ({ ...current, comments }))} maxLength={2000} placeholder="Optional comment" accessibilityLabel="Optional comment for moderators" textAlignVertical="top" />}
        {stage === 'review' ? <><AppButton label="Edit response" variant="secondary" onPress={() => setStage('edit')} /><AppButton label="Submit anonymous feedback" onPress={() => void submit()} loading={sending} /></> : <AppButton label="Review response" onPress={review} />}
      </View>}
      {role === 'lecturer' && selected && <View style={styles.card}>
        {loading && <Text style={styles.body}>Loading final ratings...</Text>}
        {aggregateLoaded && !aggregate && <Text style={styles.body}>Final ratings are unavailable. The period may still be open, moderation may be pending, or fewer than five responses were approved.</Text>}
        {aggregate && <><Text style={styles.cardTitle}>Final aggregate ratings</Text><Text style={styles.body}>Overall: {aggregate.rating.toFixed(1)} / 5</Text><Text style={styles.body}>Teaching quality: {aggregate.teachingQuality.toFixed(1)} / 5</Text><Text style={styles.body}>Communication: {aggregate.communication.toFixed(1)} / 5</Text></>}
      </View>}
      {!selected && <>
        {loading && <Text style={styles.body}>Loading periods...</Text>}
        {visible?.rows.length === 0 && <Text style={styles.body}>{role === 'student' ? 'No eligible open feedback periods.' : 'No feedback periods assigned to you.'}</Text>}
        {visible?.rows.map(period => <View style={styles.card} key={period._id}>
          <Text style={styles.cardTitle}>{period.subjectName}</Text>
          <Text style={styles.body}>{period.lecturerName} · {period.label}</Text>
          <Text style={styles.muted}>{period.academicYear} · Semester {period.semester}</Text>
          <Text style={styles.muted}>{role === 'student' ? (period.submitted ? 'Participation recorded' : 'Open for feedback') : `Period ${period.state}`}</Text>
          <AppButton label={role === 'lecturer' ? 'View final ratings' : period.submitted ? 'View participation' : 'Give feedback'} variant="secondary" onPress={() => void open(period)} />
        </View>)}
        <AppButton label="Refresh periods" variant="secondary" onPress={() => void refresh()} loading={loading} />
        {!!visible && visible.pages > 1 && <View style={styles.pages}><AppButton label="Previous" variant="secondary" disabled={page <= 1} onPress={() => setPage(value => value - 1)} /><Text style={styles.muted}>Page {visible.page} of {visible.pages}</Text><AppButton label="Next" variant="secondary" disabled={page >= visible.pages} onPress={() => setPage(value => value + 1)} /></View>}
      </>}
    </ScrollView>
  </KeyboardAvoidingView>;
}

function Rating({ label, value, disabled, onChange }: { label: string; value: number; disabled: boolean; onChange: (value: number) => void }) {
  return <View><Text style={styles.label}>{label}{value ? `: ${value} of 5` : ''}</Text><View style={styles.ratingRow}>{[1, 2, 3, 4, 5].map(score => <Pressable key={score} accessibilityRole="button" accessibilityLabel={`${label}: ${score} of 5`} accessibilityState={{ selected: score === value, disabled }} disabled={disabled} style={[styles.rating, score === value && styles.ratingSelected]} onPress={() => onChange(score)}><Text style={score === value ? styles.ratingTextSelected : styles.ratingText}>{score}</Text></Pressable>)}</View></View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.background },
  content: { padding: spacing.md, paddingBottom: 100, gap: spacing.md },
  heading: { color: palette.text, fontSize: 27, fontWeight: '800' },
  body: { color: palette.text, fontSize: 14, lineHeight: 21 },
  muted: { color: palette.textMuted, fontSize: 13, lineHeight: 19 },
  error: { color: palette.error, fontSize: 13, lineHeight: 20 },
  card: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  cardTitle: { color: palette.text, fontSize: 17, fontWeight: '800' },
  label: { color: palette.text, fontSize: 14, fontWeight: '700', marginBottom: spacing.xs },
  input: { minHeight: 96, borderWidth: 1, borderColor: palette.border, borderRadius: radius.sm, backgroundColor: palette.white, color: palette.text, padding: spacing.sm, fontSize: 14 },
  ratingRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  rating: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.surfaceMuted, borderWidth: 1, borderColor: palette.border, borderRadius: radius.sm },
  ratingSelected: { backgroundColor: palette.primary, borderColor: palette.primary },
  ratingText: { color: palette.text, fontSize: 16, fontWeight: '700' },
  ratingTextSelected: { color: palette.white, fontSize: 16, fontWeight: '700' },
  pages: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' },
});
