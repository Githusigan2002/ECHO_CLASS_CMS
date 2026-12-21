import { useEffect, useState, type ComponentProps } from 'react';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Notifications from 'expo-notifications';
import { SymbolView } from 'expo-symbols';
import {
  Alert,
  AppState,
  BackHandler,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthContext';
import { AppButton, BrandMark } from '@/components/ui';
import { PushSettings } from '@/components/PushSettings';
import { AccountSecurity } from '@/screens/AccountSecurity';
import { FeedbackScreen } from '@/screens/FeedbackScreen';
import { AttendanceScreen } from '@/screens/AttendanceScreen';
import { ResourcesScreen } from '@/screens/ResourcesScreen';
import { CourseworkScreen } from '@/screens/CourseworkScreen';
import { InboxScreen } from '@/screens/InboxScreen';
import { PrivateConcernsScreen } from '@/screens/student/PrivateConcernsScreen';
import { LecturerWorkScreen } from '@/screens/lecturer/LecturerWorkScreen';
import { AcademicReportsScreen } from '@/screens/AcademicReportsScreen';
import { academicHomeService, HomeSummary, TimetablePage, Weekday, weekdays, referenceName } from '@/services/academicHomeService';
import { pushService } from '@/services/pushService';
import { palette, radius, spacing } from '@/theme/tokens';

type Tab = 'home' | 'study' | 'inbox' | 'feedback' | 'concerns' | 'profile';
type StudySection = 'timetable' | 'attendance' | 'resources' | 'coursework' | 'manage' | 'reports';
const deviceDay = (): Weekday => weekdays[(new Date().getDay() + 6) % 7];
const maxTabBarWidth = 560;
const tabBarHorizontalInset = 12;
const tabBarPadding = 5;
const tabBarRadius = 28;
const tabBarOverlap = 32;

export function AuthenticatedHomeScreen({ openInbox, dismissInbox }: { openInbox?: boolean; dismissInbox?: () => void }) {
  const insets = useSafeAreaInsets();
  const { user, signOut, signOutLocally, refreshProfile } = useAuth();
  const { width, fontScale } = useWindowDimensions();
  const tabCount = user?.role === 'student' ? 6 : 5;
  const tabBarWidth = Math.min(maxTabBarWidth, width - insets.left - insets.right - 2 * tabBarHorizontalInset);
  const tabContentWidth = tabBarWidth - 2 * (tabBarPadding + 1);
  const tabColumns = fontScale > 1.2 || width < 340
    ? Math.max(1, Math.min(tabCount, Math.floor(tabContentWidth / (70 * fontScale))))
    : Math.max(1, Math.min(tabCount, Math.floor(tabContentWidth / 48)));
  const [selectedTab, setTab] = useState<Tab>('home');
  const tab = openInbox ? 'inbox' : selectedTab;
  const [studySection, setStudySection] = useState<StudySection>('timetable');
  const [attendanceDirty, setAttendanceDirty] = useState(false);
  const [courseworkDirty, setCourseworkDirty] = useState(false);
  const [inboxDirty, setInboxDirty] = useState(false);
  const [concernsDirty, setConcernsDirty] = useState(false);
  const [manageDirty, setManageDirty] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [day, setDay] = useState<Weekday>(deviceDay);
  const [timeZone, setTimeZone] = useState<string | null>(null);
  const [summary, setSummary] = useState<HomeSummary | null>(null);
  const [schedule, setSchedule] = useState<TimetablePage | null>(null);
  const [summaryKey, setSummaryKey] = useState('');
  const [scheduleKey, setScheduleKey] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (!user?.id || !pushService.available()) return;
    let active = true;
    const refreshToken = () => { void pushService.status().then(state => { if (active && state.enabled) return pushService.renew(); }).catch(() => undefined); };
    refreshToken();
    const tokenListener = Notifications.addPushTokenListener(refreshToken);
    const appListener = AppState.addEventListener('change', state => { if (state === 'active') refreshToken(); });
    return () => { active = false; tokenListener.remove(); appListener.remove(); };
  }, [user?.id]);

  useEffect(() => {
    let current = true;
    void academicHomeService.policyTimeZone().then(zone => {
      if (!current) return;
      setTimeZone(zone);
      if (zone) {
        try { setDay(new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: zone }).format(new Date()) as Weekday); }
        catch { setLoadError('Academic timezone is invalid. Ask your administrator to review it.'); }
      }
    }).catch(() => { if (current) setLoadError('Academic timezone is unavailable. Schedule day uses your device timezone.'); });
    return () => { current = false; };
  }, [user?.id]);

  const userId = user?.id;
  const isLecturer = user?.role === 'lecturer';
  useEffect(() => {
    if (!userId || (tab !== 'home' && !(tab === 'study' && studySection === 'timetable'))) return;
    let current = true;
    void Promise.resolve().then(() => {
      if (!current) return;
      setLoadError(null);
      setRefreshing(true);
      if (tab === 'home') { setSummary(null); setSummaryKey(''); } else { setSchedule(null); setScheduleKey(''); }
    });
    const request = tab === 'home' ? academicHomeService.summary(day, isLecturer) : academicHomeService.timetable(day, page);
    void request.then(result => {
      if (!current) return;
      if (tab === 'home') { setSummary(result as HomeSummary); setSummaryKey(`${userId}:${day}`); }
      else { setSchedule(result as TimetablePage); setScheduleKey(`${userId}:${day}:${page}`); }
    }).catch(error => { if (current) setLoadError(error instanceof Error ? error.message : 'Could not load academic data.'); })
      .finally(() => { if (current) setRefreshing(false); });
    return () => { current = false; };
  }, [userId, isLecturer, tab, studySection, day, page, revision]);

  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (tab === 'study' && studySection !== 'timetable') { navigateStudy('timetable'); return true; }
      if (tab !== 'home') { navigate('home'); return true; }
      return false;
    });
    return () => listener.remove();
  });

  if (!user) return null;
  const visibleSummary = summaryKey === `${user.id}:${day}` ? summary : null;
  const visibleSchedule = scheduleKey === `${user.id}:${day}:${page}` ? schedule : null;

  const refresh = async () => {
    if (tab !== 'profile') { setRevision(value => value + 1); return; }
    setRefreshing(true);
    try { await refreshProfile(); }
    catch { Alert.alert('Refresh failed', 'We could not refresh your profile. Please try again.'); }
    finally { setRefreshing(false); }
  };

  const confirmLogout = () => {
    Alert.alert('Sign out?', 'You will need to enter your credentials again.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => { void signOut().catch(() => Alert.alert('Server sign out not confirmed', 'You can remove this session from this device now. Server revocation could not be confirmed.', [
        { text: 'Keep session', style: 'cancel' },
        { text: 'Remove from this device', style: 'destructive', onPress: () => { void signOutLocally().catch(() => Alert.alert('Could not remove session', 'Please try again.')); } },
      ])); } },
    ]);
  };

  function navigate(next: Tab) {
    const move = () => {
      if (next !== 'inbox') dismissInbox?.();
      setTab(next);
    };
    if (tab !== next && (tab === 'study' && (studySection === 'attendance' && attendanceDirty || studySection === 'coursework' && courseworkDirty || studySection === 'manage' && manageDirty) || tab === 'inbox' && inboxDirty || tab === 'concerns' && concernsDirty)) {
      Alert.alert('Discard unsaved work?', 'Your current edits have not been saved.', [
        { text: 'Keep editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => { setAttendanceDirty(false); setCourseworkDirty(false); setInboxDirty(false); setConcernsDirty(false); setManageDirty(false); move(); } },
      ]);
      return;
    }
    move();
  }

  function navigateStudy(next: StudySection) {
    if (next === studySection) return;
    if (studySection === 'attendance' && attendanceDirty || studySection === 'coursework' && courseworkDirty || studySection === 'manage' && manageDirty) {
      Alert.alert('Discard unsaved work?', 'Your current edits have not been saved.', [
        { text: 'Keep editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => { setAttendanceDirty(false); setCourseworkDirty(false); setManageDirty(false); setStudySection(next); } },
      ]);
      return;
    }
    if (next === 'timetable') setPage(1);
    setStudySection(next);
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <BrandMark compact />
        <View style={styles.roleBadge}><Text style={styles.roleBadgeText}>{user.role === 'lecturer' ? 'Lecturer' : 'Student'}</Text></View>
      </View>

      {tab === 'home' ? (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 96 + insets.bottom }]} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={palette.primary} />}>
          <Text style={styles.eyebrow}>{user.role === 'lecturer' ? 'TEACHING' : 'STUDY'}</Text>
          <Text style={styles.heading}>Welcome, {user.name}</Text>
          <Text style={styles.subheading}>{`${day}'s overview`}{timeZone ? ` · ${timeZone}` : ' · device day'}</Text>
          {loadError && <Text accessibilityRole="alert" style={styles.error}>{loadError}</Text>}
          {!visibleSummary && !loadError && <Text style={styles.subheading}>Loading your academic overview…</Text>}
          {visibleSummary && <>
            <View style={styles.metricRow}>
              <Metric label="Timetable entries" value={visibleSummary.timetables.total} />
              <Metric label={user.role === 'lecturer' ? 'Upcoming coursework' : 'Upcoming tasks'} value={visibleSummary.assignments.upcoming} />
              <Metric label="Unread updates" value={visibleSummary.notifications.unread} />
              {user.role === 'lecturer' && <Metric label="Submitted work" value={pendingWork(visibleSummary)} />}
            </View>
            <Text style={styles.sectionTitle}>{`${day}'s classes`}</Text>
            {visibleSummary.timetables.preview.length === 0 && <Text style={styles.subheading}>No classes for this day.</Text>}
            {visibleSummary.timetables.preview.map((row, index) => <View style={styles.card} key={String(row._id ?? index)}>
              <Text style={styles.cardTitle}>{referenceName(row.subjectId as TimetablePage['rows'][number]['subjectId'], 'Subject')}</Text>
              <Text style={styles.subheading}>{String(row.startTime ?? 'Time unavailable')}–{String(row.endTime ?? 'Time unavailable')} · {referenceName(row.classId as TimetablePage['rows'][number]['classId'], 'Class')}</Text>
            </View>)}
            <AppButton label="View full timetable" variant="secondary" onPress={() => { setStudySection('timetable'); navigate('study'); }} />
            <Text style={styles.sectionTitle}>Upcoming coursework</Text>
            {visibleSummary.assignments.preview.length === 0 && <Text style={styles.subheading}>No upcoming assignments.</Text>}
            {visibleSummary.assignments.preview.map((row, index) => <View style={styles.card} key={String(row._id ?? index)}><Text style={styles.cardTitle}>{String(row.title ?? 'Assignment')}</Text><Text style={styles.subheading}>{row.dueDate ? `Due ${new Date(String(row.dueDate)).toLocaleDateString()}` : 'Due date unavailable'}</Text></View>)}
          </>}
        </ScrollView>
      ) : tab === 'study' ? (
        <View style={styles.studyRoot}>
          <View style={styles.studyTabs}>
            {(['timetable', 'attendance', 'resources', 'coursework', ...(user.role === 'lecturer' ? ['manage' as const] : []), 'reports'] as StudySection[]).map(section => <Pressable key={section} accessibilityRole="tab" accessibilityState={{ selected: studySection === section }} onPress={() => navigateStudy(section)} style={[styles.studyTab, studySection === section && styles.studyTabActive]}><Text style={studySection === section ? styles.studyTabTextActive : styles.studyTabText}>{section === 'resources' ? 'Materials' : section === 'coursework' ? 'Coursework' : section === 'attendance' ? 'Attendance' : section === 'manage' ? 'Manage' : section === 'reports' ? 'Reports' : 'Timetable'}</Text></Pressable>)}
          </View>
          {studySection === 'timetable' ? <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 96 + insets.bottom }]} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={palette.primary} />}>
          <Text style={styles.heading}>{user.role === 'lecturer' ? 'Teaching timetable' : 'My timetable'}</Text>
          <Text style={styles.subheading}>Weekly times{timeZone ? ` · ${timeZone}` : ' · academic timezone unavailable'}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Choose timetable day" contentContainerStyle={styles.days}>
            {weekdays.map(value => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: day === value }} onPress={() => { setDay(value); setPage(1); }} style={[styles.day, day === value && styles.dayActive]}><Text style={day === value ? styles.dayTextActive : styles.dayText}>{value.slice(0, 3)}</Text></Pressable>)}
          </ScrollView>
          {loadError && <Text accessibilityRole="alert" style={styles.error}>{loadError}</Text>}
          {!visibleSchedule && !loadError && <Text style={styles.subheading}>Loading timetable…</Text>}
          {visibleSchedule?.rows.length === 0 && <Text style={styles.subheading}>No classes on {day}.</Text>}
          {visibleSchedule?.rows.map(row => <View style={styles.card} key={row._id}>
            <Text style={styles.cardTitle}>{referenceName(row.subjectId, 'Subject')}</Text>
            <Text style={styles.subheading}>{row.startTime || 'Time unavailable'}–{row.endTime || 'Time unavailable'} · {referenceName(row.classId, 'Class')}</Text>
            {!!row.room && <Text style={styles.subheading}>Room {row.room}</Text>}
          </View>)}
          {!!visibleSchedule && visibleSchedule.pages > 1 && <View style={styles.pageActions}>
            <AppButton label="Previous" variant="secondary" disabled={page <= 1} onPress={() => setPage(value => value - 1)} />
            <Text style={styles.subheading}>Page {visibleSchedule.page} of {visibleSchedule.pages}</Text>
            <AppButton label="Next" variant="secondary" disabled={page >= visibleSchedule.pages} onPress={() => setPage(value => value + 1)} />
          </View>}
          </ScrollView> : studySection === 'attendance' ? (
            <AttendanceScreen key={user.id} role={user.role} onDirtyChange={setAttendanceDirty} />
          ) : studySection === 'resources' ? (
            <ResourcesScreen key={user.id} role={user.role} />
          ) : studySection === 'manage' && user.role === 'lecturer' ? (
            <LecturerWorkScreen key={user.id} onDirtyChange={setManageDirty} />
          ) : studySection === 'reports' ? (
            <AcademicReportsScreen key={user.id} />
          ) : (
            <CourseworkScreen key={user.id} role={user.role} onDirtyChange={setCourseworkDirty} />
          )}
        </View>
      ) : tab === 'inbox' ? (
        <InboxScreen key={user.id} role={user.role} userId={user.id} onDirtyChange={setInboxDirty} onNavigate={destination => { setStudySection(destination); navigate('study'); }} />
      ) : tab === 'feedback' ? (
        <FeedbackScreen key={user.id} role={user.role} />
      ) : tab === 'concerns' && user.role === 'student' ? (
        <PrivateConcernsScreen key={user.id} onDirtyChange={setConcernsDirty} />
      ) : (
        <FlatList
          data={[{ id: 'profile' }]}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.content, { paddingBottom: 96 + insets.bottom }]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.primary} />}
          renderItem={() => (
            <View>
              <Text style={styles.eyebrow}>ACCOUNT</Text>
              <Text style={styles.heading}>Profile</Text>
              <Text style={styles.subheading}>Information verified by the ECHO CLASS server</Text>
              <View style={styles.profileCard}>
                <View style={styles.avatar}><Text style={styles.avatarText}>{user.name.charAt(0).toUpperCase()}</Text></View>
                <Text style={styles.profileName}>{user.name}</Text>
                <Text style={styles.profileEmail}>{user.email}</Text>
                <View style={styles.divider} />
                <ProfileRow label="Account ID" value={user.id} />
                <ProfileRow label="Role" value={user.role === 'lecturer' ? 'Lecturer' : 'Student'} />
              </View>
              <View style={styles.profileActions}>
                <AppButton label="Refresh profile" onPress={() => void refresh()} loading={refreshing} variant="secondary" />
                <AppButton label="Sign out" onPress={confirmLogout} variant="danger" />
              </View>
              <AccountSecurity />
              <PushSettings />
              <Text style={styles.profileNote}>Profile editing is not exposed by the current backend API.</Text>
            </View>
          )}
        />
      )}

      <View pointerEvents="box-none" style={[styles.tabDock, { paddingBottom: insets.bottom + spacing.sm, paddingLeft: insets.left + tabBarHorizontalInset, paddingRight: insets.right + tabBarHorizontalInset }]}>
        <View style={styles.tabBar}>
          <TabBarSurface />
          <TabButton columns={tabColumns} label="Home" icon={{ ios: 'house', android: 'home', web: 'home' }} active={tab === 'home'} onPress={() => navigate('home')} />
          <TabButton columns={tabColumns} label="Study" icon={{ ios: 'book.closed', android: 'menu_book', web: 'menu_book' }} active={tab === 'study'} onPress={() => navigate('study')} />
          <TabButton columns={tabColumns} label="Inbox" icon={{ ios: 'tray', android: 'inbox', web: 'inbox' }} active={tab === 'inbox'} onPress={() => navigate('inbox')} />
          <TabButton columns={tabColumns} label="Feedback" icon={{ ios: 'text.bubble', android: 'rate_review', web: 'rate_review' }} active={tab === 'feedback'} onPress={() => navigate('feedback')} />
          {user.role === 'student' && <TabButton columns={tabColumns} label="Concerns" icon={{ ios: 'exclamationmark.circle', android: 'report', web: 'report' }} active={tab === 'concerns'} onPress={() => navigate('concerns')} />}
          <TabButton columns={tabColumns} label="Profile" icon={{ ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' }} active={tab === 'profile'} onPress={() => navigate('profile')} />
        </View>
      </View>
    </View>
  );
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return <View style={styles.profileRow}><Text style={styles.profileLabel}>{label}</Text><Text style={styles.profileValue} selectable>{value}</Text></View>;
}

function Metric({ label, value }: { label: string; value: number }) {
  const { fontScale } = useWindowDimensions();
  return <View style={[styles.metric, fontScale > 1.2 && styles.metricLargeText]}><Text style={styles.metricValue}>{value}</Text><Text style={styles.metricLabel}>{label}</Text></View>;
}

function pendingWork(summary: HomeSummary): number {
  const submitted = (metric: HomeSummary['assignmentSubmissions']) => (metric?.statuses.submitted ?? 0) + (metric?.statuses.late ?? 0);
  return submitted(summary.assignmentSubmissions) + submitted(summary.practicalSubmissions);
}

function TabBarSurface() {
  const nativeGlass = Platform.OS === 'ios' && isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.tabBarSurface}>
      {nativeGlass ? (
        <GlassView glassEffectStyle="clear" style={styles.tabBarGlass} />
      ) : (
        <View style={styles.tabBarFrost} />
      )}
    </View>
  );
}

function TabButton({ columns, label, icon, active, onPress }: { columns: number; label: string; icon: ComponentProps<typeof SymbolView>['name']; active: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: active }} onPress={onPress} style={({ pressed }) => [styles.tabButton, { width: `${100 / columns}%` }, active && styles.tabButtonActive, pressed && styles.tabButtonPressed]}>
      <SymbolView name={icon} size={22} tintColor={active ? palette.primaryDark : palette.text} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
      <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.background },
  studyRoot: { flex: 1 },
  studyTabs: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: palette.surface, borderBottomWidth: 1, borderBottomColor: palette.border, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, gap: spacing.sm },
  studyTab: { flexGrow: 1, flexBasis: '40%', minHeight: 48, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: palette.border, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  studyTabActive: { backgroundColor: palette.primary, borderColor: palette.primary },
  studyTabText: { color: palette.text, fontSize: 13, fontWeight: '700' },
  studyTabTextActive: { color: palette.white, fontSize: 13, fontWeight: '700' },
  header: { minHeight: 64, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: palette.surface, borderBottomWidth: 1, borderBottomColor: palette.border },
  roleBadge: { backgroundColor: '#EEF2FF', paddingHorizontal: 11, paddingVertical: 6, borderRadius: radius.pill },
  roleBadgeText: { color: palette.primaryDark, fontSize: 12, fontWeight: '700' },
  content: { padding: spacing.md, gap: spacing.md },
  eyebrow: { color: palette.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.4 },
  heading: { color: palette.text, fontSize: 27, fontWeight: '800' },
  subheading: { color: palette.textMuted, fontSize: 14, lineHeight: 20 },
  error: { color: palette.error, fontSize: 13, lineHeight: 19 },
  metricRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  metric: { minWidth: 95, flexGrow: 1, flexBasis: '30%', backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: radius.md, padding: spacing.md },
  metricLargeText: { flexBasis: '45%' },
  metricValue: { color: palette.primary, fontSize: 22, fontWeight: '800' },
  metricLabel: { color: palette.textMuted, fontSize: 12, lineHeight: 17 },
  card: { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs },
  cardTitle: { color: palette.text, fontSize: 15, fontWeight: '700' },
  days: { gap: spacing.sm, paddingVertical: spacing.sm },
  day: { borderColor: palette.border, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: palette.surface },
  dayActive: { backgroundColor: palette.primary, borderColor: palette.primary },
  dayText: { color: palette.text, fontSize: 13, fontWeight: '700' },
  dayTextActive: { color: palette.white, fontSize: 13, fontWeight: '700' },
  pageActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  sectionTitle: { marginTop: spacing.lg, color: palette.text, fontSize: 18, fontWeight: '800' },
  profileCard: { backgroundColor: palette.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: palette.border, padding: spacing.lg, alignItems: 'center', marginTop: spacing.lg },
  avatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: palette.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: palette.white, fontSize: 30, fontWeight: '800' },
  profileName: { color: palette.text, fontSize: 20, fontWeight: '800', marginTop: 14 },
  profileEmail: { color: palette.textMuted, fontSize: 14, marginTop: 3 },
  divider: { width: '100%', height: 1, backgroundColor: palette.border, marginVertical: spacing.lg },
  profileRow: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.sm },
  profileLabel: { color: palette.textMuted, fontSize: 13 },
  profileValue: { color: palette.text, fontSize: 13, fontWeight: '700', flex: 1, textAlign: 'right' },
  profileActions: { gap: spacing.md, marginTop: spacing.lg },
  profileNote: { color: palette.textMuted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: spacing.md },
  tabDock: { flexShrink: 0, marginTop: -tabBarOverlap },
  tabBar: {
    alignSelf: 'center', width: '100%', maxWidth: maxTabBarWidth, flexDirection: 'row', flexWrap: 'wrap',
    justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(106, 125, 176, 0.32)',
    borderTopColor: 'rgba(255, 255, 255, 0.90)', borderRadius: tabBarRadius, padding: tabBarPadding,
    boxShadow: '0 8px 22px rgba(30, 41, 89, 0.16), 0 1px 4px rgba(30, 41, 89, 0.12)',
  },
  tabBarSurface: { ...StyleSheet.absoluteFill, borderRadius: tabBarRadius - 1, overflow: 'hidden' },
  tabBarGlass: { ...StyleSheet.absoluteFill, borderRadius: tabBarRadius - 1 },
  tabBarFrost: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(245, 248, 255, 0.36)',
    experimental_backgroundImage: 'linear-gradient(150deg, rgba(255, 255, 255, 0.50), rgba(255, 255, 255, 0.05) 48%, rgba(192, 209, 251, 0.18))',
  },
  tabButton: {
    minHeight: 52, paddingHorizontal: 1, paddingVertical: spacing.xs, alignItems: 'center',
    justifyContent: 'center', gap: 3, borderRadius: radius.lg, borderWidth: 1, borderColor: 'transparent',
  },
  tabButtonActive: { backgroundColor: 'rgba(226, 230, 255, 0.74)', borderColor: 'rgba(79, 70, 229, 0.22)' },
  tabButtonPressed: { backgroundColor: 'rgba(210, 217, 250, 0.72)' },
  tabLabel: { color: palette.text, fontSize: 11, fontWeight: '600', textAlign: 'center' },
  tabLabelActive: { color: palette.primaryDark, fontWeight: '800' },
});

