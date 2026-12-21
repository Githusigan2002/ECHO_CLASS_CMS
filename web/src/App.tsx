import { lazy, Suspense } from 'react';
const TeachingWorkspace = lazy(() => import('./pages/features/TeachingWorkspace').then(module => ({ default: module.TeachingWorkspace })));
const NotificationInbox = lazy(() => import('./pages/features/NotificationInbox').then(module => ({ default: module.NotificationInbox })));
const FeedbackWorkspace = lazy(() => import('./pages/features/FeedbackWorkspace').then(module => ({ default: module.FeedbackWorkspace })));
const CaseWorkspace = lazy(() => import('./pages/features/CaseWorkspace').then(module => ({ default: module.CaseWorkspace })));
const SessionAttendancePage = lazy(() => import('./pages/features/SessionAttendancePage').then(module => ({ default: module.SessionAttendancePage })));
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
const LoginPage = lazy(() => import('./pages/LoginPage').then(module => ({ default: module.LoginPage })));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage').then(module => ({ default: module.ForgotPasswordPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then(module => ({ default: module.DashboardPage })));
const LandingPage = lazy(() => import('./pages/LandingPage').then(module => ({ default: module.LandingPage })));
const MaintenancePage = lazy(() => import('./pages/MaintenancePage').then(module => ({ default: module.MaintenancePage })));

// Super Admin Platform Owner Portal
const PlatformSystemSettingsPage = lazy(() => import('./pages/features/super-admin/PlatformSystemSettingsPage').then(module => ({ default: module.PlatformSystemSettingsPage })));

import './App.css';
import './scrollbars.css';
const LivePlatformOverview = lazy(() => import('./pages/features/super-admin/LivePlatformPages').then(module => ({ default: module.LivePlatformOverview })));
const LiveUniversitiesPage = lazy(() => import('./pages/features/super-admin/LivePlatformPages').then(module => ({ default: module.LiveUniversitiesPage })));
const LiveUniversityForm = lazy(() => import('./pages/features/super-admin/LivePlatformPages').then(module => ({ default: module.LiveUniversityForm })));
const LiveUniversityDetail = lazy(() => import('./pages/features/super-admin/LivePlatformPages').then(module => ({ default: module.LiveUniversityDetail })));
const LiveAnnouncementsPage = lazy(() => import('./pages/features/super-admin/LivePlatformPages').then(module => ({ default: module.LiveAnnouncementsPage })));
const LiveAuditPage = lazy(() => import('./pages/features/super-admin/LivePlatformPages').then(module => ({ default: module.LiveAuditPage })));
import { RouteGuard } from './components/auth/RouteGuard';
import { AuthenticatedAcademicAssistant } from './components/assistant/AcademicAssistantWidget';
const AcademicResourcePage = lazy(() => import('./pages/features/AcademicResourcePage').then(module => ({ default: module.AcademicResourcePage })));
const AcademicOverviewPage = lazy(() => import('./pages/features/AcademicOverviewPage').then(module => ({ default: module.AcademicOverviewPage })));
const AcademicClassesPage = lazy(() => import('./pages/features/AcademicOverviewPage').then(module => ({ default: module.AcademicClassesPage })));
const AcademicPerformancePage = lazy(() => import('./pages/features/AcademicOverviewPage').then(module => ({ default: module.AcademicPerformancePage })));
const AcademicAccountPage = lazy(() => import('./pages/features/AcademicAccountPage').then(module => ({ default: module.AcademicAccountPage })));
const PlatformAccountPage = lazy(() => import('./pages/features/super-admin/PlatformAccountPage').then(module => ({ default: module.PlatformAccountPage })));
const ConnectedUniversityAdminsPage = lazy(() => import('./pages/features/super-admin/ConnectedUniversityAdminsPage').then(module => ({ default: module.ConnectedUniversityAdminsPage })));
const AcademicReportsPage = lazy(() => import('./pages/features/AcademicReportsPage').then(module => ({ default: module.AcademicReportsPage })));

function App() {
  return (
    <BrowserRouter>
      <RouteGuard>
      <Suspense fallback={<p role="status">Loading page...</p>}>
      <Routes>
        {/* Auth Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ForgotPasswordPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />

        <Route path="/super-admin" element={<Navigate to="/super-admin/dashboard" replace />} />
        <Route path="/super-admin/dashboard" element={<LivePlatformOverview />} />
        <Route path="/super-admin/universities" element={<LiveUniversitiesPage />} />
        <Route path="/super-admin/universities/:id" element={<LiveUniversityDetail />} />
        <Route path="/super-admin/universities/register" element={<LiveUniversityForm />} />
        <Route path="/super-admin/universities/edit/:id" element={<LiveUniversityForm />} />
        <Route path="/super-admin/administrators" element={<ConnectedUniversityAdminsPage />} />
        <Route path="/super-admin/analytics" element={<LivePlatformOverview analytics />} />
        <Route path="/super-admin/announcements" element={<LiveAnnouncementsPage />} />
        <Route path="/super-admin/notifications" element={<NotificationInbox portal="super-admin" />} />
        <Route path="/super-admin/audit-logs" element={<LiveAuditPage />} />
        <Route path="/super-admin/settings" element={<PlatformSystemSettingsPage />} />
        <Route path="/super-admin/profile" element={<PlatformAccountPage />} />

        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="/admin/dashboard" element={<AcademicOverviewPage portal="admin" />} />
        <Route path="/admin/university" element={<AcademicResourcePage portal="admin" resource="universities" title="University" writable />} />
        <Route path="/admin/faculties" element={<AcademicResourcePage portal="admin" resource="faculties" title="Faculties" writable template={{ name: '', code: '' }} />} />
        <Route path="/admin/departments" element={<AcademicResourcePage portal="admin" resource="departments" title="Departments" writable template={{ name: '', code: '', facultyId: '' }} />} />
        <Route path="/admin/batches" element={<AcademicResourcePage portal="admin" resource="batches" title="Batches" writable template={{ name: '', courseId: '', academicYear: '' }} />} />
        <Route path="/admin/courses" element={<AcademicResourcePage portal="admin" resource="programmes" title="Programmes" writable template={{ name: '', code: '', departmentId: '', durationYears: 4 }} />} />
        <Route path="/admin/subjects" element={<AcademicResourcePage portal="admin" resource="subjects" title="Subjects" writable template={{ name: '', code: '', courseId: '', semester: 1, credits: 3 }} />} />
        <Route path="/admin/classes" element={<AcademicResourcePage portal="admin" resource="classes" title="Classes" writable template={{ name: '', batchId: '', semester: 1 }} />} />
        <Route path="/admin/timetable" element={<TeachingWorkspace portal="admin" />} />

        {/* People Management */}
        <Route path="/admin/students" element={<AcademicResourcePage portal="admin" resource="students" title="Students" writable />} />
        <Route path="/admin/students/:id" element={<AcademicResourcePage portal="admin" resource="students" title="Students" writable personMode="detail" />} />
        <Route path="/admin/students/add" element={<AcademicResourcePage portal="admin" resource="students" title="Students" writable personMode="create" />} />
        <Route path="/admin/students/edit/:id" element={<AcademicResourcePage portal="admin" resource="students" title="Students" writable personMode="edit" />} />
        <Route path="/admin/lecturers" element={<AcademicResourcePage portal="admin" resource="lecturers" title="Lecturers" writable />} />
        <Route path="/admin/lecturers/:id" element={<AcademicResourcePage portal="admin" resource="lecturers" title="Lecturers" writable personMode="detail" />} />
        <Route path="/admin/lecturers/add" element={<AcademicResourcePage portal="admin" resource="lecturers" title="Lecturers" writable personMode="create" />} />
        <Route path="/admin/lecturers/edit/:id" element={<AcademicResourcePage portal="admin" resource="lecturers" title="Lecturers" writable personMode="edit" />} />

        {/* Class Operations & Reports */}
        <Route path="/admin/attendance/legacy" element={<AcademicResourcePage portal="admin" resource="attendance" title="Legacy attendance" />} />
        <Route path="/admin/attendance" element={<SessionAttendancePage portal="admin" />} />
        <Route path="/admin/practicals" element={<AcademicResourcePage portal="admin" resource="practicals" title="Practical Exercises" writable />} />
        <Route path="/admin/assignments" element={<AcademicResourcePage portal="admin" resource="assignments" title="Assignments" writable />} />
        <Route path="/admin/resources" element={<AcademicResourcePage portal="admin" resource="resources" title="Learning Resources" writable />} />
        <Route path="/admin/grades" element={<AcademicResourcePage portal="admin" resource="grades" title="Grades" writable />} />
        <Route path="/admin/reports" element={<AcademicReportsPage portal="admin" />} />

        {/* Welfare, Safety & System */}
        <Route path="/admin/feedback" element={<FeedbackWorkspace portal="admin" />} />
        <Route path="/admin/feedback/ordinary" element={<AcademicResourcePage portal="admin" resource="feedback" title="Ordinary identifiable feedback" />} />
        <Route path="/admin/harassment" element={<CaseWorkspace portal="admin" />} />
        <Route path="/admin/announcements" element={<AcademicResourcePage portal="admin" resource="announcements" title="Announcements" writable />} />
        <Route path="/admin/notifications" element={<NotificationInbox portal="admin" />} />
        <Route path="/admin/profile" element={<AcademicAccountPage portal="admin" />} />
        <Route path="/admin/settings" element={<AcademicAccountPage portal="admin" settings />} />

        <Route path="/lecturer" element={<Navigate to="/lecturer/dashboard" replace />} />
        <Route path="/lecturer/dashboard" element={<AcademicOverviewPage portal="lecturer" />} />
        <Route path="/lecturer/timetable" element={<TeachingWorkspace portal="lecturer" />} />
        <Route path="/lecturer/classes" element={<AcademicClassesPage />} />
        <Route path="/lecturer/attendance/legacy" element={<AcademicResourcePage portal="lecturer" resource="attendance" title="Legacy attendance" />} />
        <Route path="/lecturer/attendance" element={<SessionAttendancePage portal="lecturer" />} />
        <Route path="/lecturer/assignments" element={<AcademicResourcePage portal="lecturer" resource="assignments" title="Assignments" writable />} />
        <Route path="/lecturer/practicals" element={<AcademicResourcePage portal="lecturer" resource="practicals" title="Practical Exercises" writable />} />
        <Route path="/lecturer/resources" element={<AcademicResourcePage portal="lecturer" resource="resources" title="Learning Resources" writable />} />
        <Route path="/lecturer/grades" element={<AcademicResourcePage portal="lecturer" resource="grades" title="Grades" writable />} />
        <Route path="/lecturer/performance" element={<AcademicPerformancePage />} />
        <Route path="/lecturer/reports" element={<AcademicReportsPage portal="lecturer" />} />
        <Route path="/lecturer/feedback" element={<FeedbackWorkspace portal="lecturer" />} />
        <Route path="/lecturer/feedback/ordinary" element={<AcademicResourcePage portal="lecturer" resource="feedback" title="Ordinary identifiable feedback" />} />
        <Route path="/lecturer/announcements" element={<AcademicResourcePage portal="lecturer" resource="announcements" title="Announcements" writable />} />
        <Route path="/lecturer/notifications" element={<NotificationInbox portal="lecturer" />} />
        <Route path="/lecturer/profile" element={<AcademicAccountPage portal="lecturer" />} />
        <Route path="/lecturer/settings" element={<AcademicAccountPage portal="lecturer" settings />} />

        <Route path="/student" element={<Navigate to="/student/dashboard" replace />} />
        <Route path="/student/dashboard" element={<AcademicOverviewPage portal="student" />} />
        <Route path="/student/timetable" element={<TeachingWorkspace portal="student" />} />
        <Route path="/student/attendance/legacy" element={<AcademicResourcePage portal="student" resource="attendance" title="Legacy attendance" />} />
        <Route path="/student/attendance" element={<SessionAttendancePage portal="student" />} />
        <Route path="/student/assignments" element={<AcademicResourcePage portal="student" resource="assignments" title="Assignments" />} />
        <Route path="/student/practicals" element={<AcademicResourcePage portal="student" resource="practicals" title="Practical Exercises" />} />
        <Route path="/student/resources" element={<AcademicResourcePage portal="student" resource="resources" title="Learning Resources" />} />
        <Route path="/student/grades" element={<AcademicResourcePage portal="student" resource="grades" title="Grades" />} />
        <Route path="/student/reports" element={<AcademicReportsPage portal="student" />} />
        <Route path="/student/feedback" element={<AcademicResourcePage portal="student" resource="feedback" title="Ordinary identifiable feedback" writable template={{ isAnonymous: false }} />} />
        <Route path="/student/anonymous-feedback" element={<FeedbackWorkspace portal="student" />} />
        <Route path="/student/harassment" element={<CaseWorkspace portal="student" />} />
        <Route path="/student/notifications" element={<NotificationInbox portal="student" />} />
        <Route path="/student/profile" element={<AcademicAccountPage portal="student" />} />
        <Route path="/student/settings" element={<AcademicAccountPage portal="student" settings />} />

        <Route path="/admin/assignment-submissions" element={<AcademicResourcePage portal="admin" resource="assignment-submissions" title="Assignment submissions" writable />} />
        <Route path="/admin/practical-submissions" element={<AcademicResourcePage portal="admin" resource="practical-submissions" title="Practical submissions" writable />} />
        <Route path="/lecturer/assignment-submissions" element={<AcademicResourcePage portal="lecturer" resource="assignment-submissions" title="Assignment submissions" writable />} />
        <Route path="/lecturer/practical-submissions" element={<AcademicResourcePage portal="lecturer" resource="practical-submissions" title="Practical submissions" writable />} />
        <Route path="/student/assignment-submissions" element={<AcademicResourcePage portal="student" resource="assignment-submissions" title="Assignment submissions" writable />} />
        <Route path="/student/practical-submissions" element={<AcademicResourcePage portal="student" resource="practical-submissions" title="Practical submissions" writable />} />
        <Route path="/student/announcements" element={<AcademicResourcePage portal="student" resource="announcements" title="Announcements" />} />
        <Route path="/admin/platform" element={<Navigate to="/admin/dashboard" replace />} />

        {/* Public maintenance screen — accessible without auth */}
        <Route path="/maintenance" element={<MaintenancePage />} />

        {/* Fallbacks */}
        <Route path="/" element={<LandingPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
      <AuthenticatedAcademicAssistant />
      </RouteGuard>
    </BrowserRouter>
  );
}

export default App;
