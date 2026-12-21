import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppButton, FormField } from '@/components/ui';
import { ReportKind, ReportPage, academicReportService } from '@/services/academicReportService';
import { palette, radius, spacing } from '@/theme/tokens';

const kinds: ReportKind[] = ['attendance', 'assessments', 'grades'];
const initialFrom = () => new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
const initialTo = () => new Date().toISOString().slice(0, 10);
const validDate = (value: string) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(new Date(value).getTime()) && new Date(value).toISOString().slice(0, 10) === value;
const label = (value: string) => value.replace(/([A-Z])/g, ' $1').replace(/^./, first => first.toUpperCase());

export function AcademicReportsScreen() {
  const [kind, setKind] = useState<ReportKind>('attendance');
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [applied, setApplied] = useState(() => ({ from: initialFrom(), to: initialTo() }));
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [report, setReport] = useState<ReportPage | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => { if (active) { setReport(null); setLoading(true); setError(null); } });
    void academicReportService.page(kind, page, applied.from, applied.to).then(value => { if (active) setReport(value); })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Could not load report.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [kind, page, applied, revision]);

  const apply = () => {
    if (!validDate(from) || !validDate(to) || from && to && from > to) { setError('Enter valid dates in YYYY-MM-DD order.'); return; }
    if (from && to && new Date(to).getTime() - new Date(from).getTime() > 366 * 86400000) { setError('Choose a range of at most 366 days.'); return; }
    setPage(1); setApplied({ from, to });
  };
  return <ScrollView style={styles.root} contentContainerStyle={styles.content}>
    <Text style={styles.heading}>Academic reports</Text>
    <Text style={styles.muted}>Current server data only. Reports are scoped to your account and may take time to load. Sensitive case and feedback records are excluded.</Text>
    <View style={styles.row}>{kinds.map(value => <AppButton key={value} label={label(value)} variant={kind === value ? 'primary' : 'secondary'} onPress={() => { setKind(value); setPage(1); }} />)}</View>
    <View style={styles.card}><FormField label="From (optional, YYYY-MM-DD)" value={from} maxLength={10} onChangeText={setFrom} /><FormField label="To (optional, YYYY-MM-DD)" value={to} maxLength={10} onChangeText={setTo} /><AppButton label="Apply dates" variant="secondary" onPress={apply} /></View>
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {loading && <Text style={styles.muted}>Loading report…</Text>}
    {report && <><Text style={styles.muted}>{report.total} scoped rows · generated {new Date(report.generatedAt).toLocaleString()}</Text>
      {report.rows.length === 0 && <Text style={styles.muted}>No records in this range.</Text>}
      {report.rows.map((row, index) => <View key={`${page}:${index}`} style={styles.card}>{report.columns.map(column => <View key={column} style={styles.item}><Text style={styles.label}>{label(column)}</Text><Text style={styles.value}>{row[column] === null ? 'Unavailable' : String(row[column])}</Text></View>)}</View>)}
      {report.pages > 1 && <View style={styles.row}><AppButton label="Previous" variant="secondary" disabled={page <= 1} onPress={() => setPage(value => value - 1)} /><Text>{report.page}/{report.pages}</Text><AppButton label="Next" variant="secondary" disabled={page >= report.pages} onPress={() => setPage(value => value + 1)} /></View>}
      <AppButton label="Refresh report" variant="secondary" onPress={() => setRevision(value => value + 1)} />
    </>}
  </ScrollView>;
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: palette.background }, content: { padding: spacing.md, paddingBottom: 100, gap: spacing.md }, heading: { color: palette.text, fontSize: 27, fontWeight: '800' }, muted: { color: palette.textMuted, fontSize: 13, lineHeight: 19 }, error: { color: palette.error, fontSize: 13, lineHeight: 19 }, row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm }, card: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm }, item: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.sm }, label: { color: palette.textMuted, fontSize: 13 }, value: { color: palette.text, fontSize: 13, fontWeight: '600' } });
