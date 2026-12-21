import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminLayout } from '../../layouts/AdminLayout';
import { LecturerLayout } from '../../layouts/LecturerLayout';
import { StudentLayout } from '../../layouts/StudentLayout';
import { SuperAdminLayout } from '../../layouts/SuperAdminLayout';
import { apiErrorMessage } from '../../services/apiClient';
import { resourceService, type ApiRecord } from '../../services/resourceService';
import {
  IconUniversity, IconAnnouncement, IconFaculty, IconDepartment,
  IconCourse, IconClass, IconTimetable, IconAssignment,
  IconHarassment, IconAttendance, IconPractical, IconResource,
  IconGrade, IconFeedback, IconNotification, IconStudent,
  IconLecturer
} from '../../components/common/Icons';

type Portal = 'admin' | 'lecturer' | 'student' | 'super_admin';

interface StatMetric {
  resource: string;
  label: string;
  icon: React.ReactNode;
  color: string;
  bg: string;
  path: string;
}

const PORTAL_CONFIGS: Record<
  Portal,
  {
    title: string;
    subtitle: string;
    metrics: StatMetric[];
    shortcuts: Array<{ label: string; path: string; icon: React.ReactNode; desc: string }>;
  }
> = {
  super_admin: {
    title: 'Platform Overview',
    subtitle: 'System-wide university tenants, active institutions, and platform health',
    metrics: [
      { resource: 'universities', label: 'Universities', icon: <IconUniversity size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/super-admin/universities' },
      { resource: 'announcements', label: 'Announcements', icon: <IconAnnouncement size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/super-admin/announcements' },
    ],
    shortcuts: [
      { label: 'Register University', path: '/super-admin/universities', icon: <IconUniversity size={20} color="#1E3A5F" />, desc: 'Add new university tenant' },
      { label: 'University Admins', path: '/super-admin/administrators', icon: <IconLecturer size={20} color="#1E3A5F" />, desc: 'Provision tenant administrator accounts' },
      { label: 'Platform Announcements', path: '/super-admin/announcements', icon: <IconAnnouncement size={20} color="#1E3A5F" />, desc: 'Broadcast global system notices' },
    ],
  },
  admin: {
    title: 'University Admin Dashboard',
    subtitle: 'Manage academic departments, courses, faculties, classes, and schedules',
    metrics: [
      { resource: 'faculties', label: 'Faculties', icon: <IconFaculty size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/admin/faculties' },
      { resource: 'departments', label: 'Departments', icon: <IconDepartment size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/admin/departments' },
      { resource: 'programmes', label: 'Programmes', icon: <IconCourse size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/admin/courses' },
      { resource: 'classes', label: 'Classes', icon: <IconClass size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/admin/classes' },
      { resource: 'timetables', label: 'Timetables', icon: <IconTimetable size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/admin/timetable' },
      { resource: 'assignments', label: 'Assignments', icon: <IconAssignment size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/admin/assignments' },
      { resource: 'harassment-reports', label: 'Grievance Reports', icon: <IconHarassment size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/admin/harassment' },
      { resource: 'announcements', label: 'Announcements', icon: <IconAnnouncement size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/admin/announcements' },
    ],
    shortcuts: [
      { label: 'Manage Faculties', path: '/admin/faculties', icon: <IconFaculty size={20} color="#1E3A5F" />, desc: 'Configure university faculties' },
      { label: 'Academic Classes', path: '/admin/classes', icon: <IconClass size={20} color="#1E3A5F" />, desc: 'Create and assign cohort classes' },
      { label: 'Timetable Scheduling', path: '/admin/timetable', icon: <IconTimetable size={20} color="#1E3A5F" />, desc: 'Assign hall slots and lecturers' },
      { label: 'Student Directory', path: '/admin/students', icon: <IconStudent size={20} color="#1E3A5F" />, desc: 'Inspect enrolled students & GPAs' },
    ],
  },
  lecturer: {
    title: 'Lecturer Portal Dashboard',
    subtitle: 'Access your assigned lecture classes, coursework assignments, and attendance logs',
    metrics: [
      { resource: 'timetables', label: 'Classes & Sessions', icon: <IconTimetable size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/lecturer/timetable' },
      { resource: 'attendance', label: 'Attendance Logs', icon: <IconAttendance size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/lecturer/attendance' },
      { resource: 'assignments', label: 'Assignments', icon: <IconAssignment size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/lecturer/assignments' },
      { resource: 'practicals', label: 'Practicals & Labs', icon: <IconPractical size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/lecturer/practicals' },
      { resource: 'resources', label: 'Learning Materials', icon: <IconResource size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/lecturer/resources' },
      { resource: 'grades', label: 'Grades & Results', icon: <IconGrade size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/lecturer/grades' },
      { resource: 'feedback', label: 'Course Feedback', icon: <IconFeedback size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/lecturer/feedback' },
      { resource: 'announcements', label: 'Announcements', icon: <IconAnnouncement size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/lecturer/announcements' },
    ],
    shortcuts: [
      { label: 'Weekly Timetable', path: '/lecturer/timetable', icon: <IconTimetable size={20} color="#1E3A5F" />, desc: 'Inspect lecture schedule' },
      { label: 'Mark Attendance', path: '/lecturer/attendance', icon: <IconAttendance size={20} color="#1E3A5F" />, desc: 'Record student attendance' },
      { label: 'Create Assignment', path: '/lecturer/assignments', icon: <IconAssignment size={20} color="#1E3A5F" />, desc: 'Post new student coursework' },
      { label: 'Upload Materials', path: '/lecturer/resources', icon: <IconResource size={20} color="#1E3A5F" />, desc: 'Share lecture slides & notes' },
    ],
  },
  student: {
    title: 'Student Learning Hub',
    subtitle: 'Stay on top of your class timetable, coursework deadlines, practicals, and grades',
    metrics: [
      { resource: 'timetables', label: 'My Timetable', icon: <IconTimetable size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/student/timetable' },
      { resource: 'attendance', label: 'My Attendance', icon: <IconAttendance size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/student/attendance' },
      { resource: 'assignments', label: 'Assignments', icon: <IconAssignment size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/student/assignments' },
      { resource: 'practicals', label: 'Lab Practicals', icon: <IconPractical size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/student/practicals' },
      { resource: 'resources', label: 'Learning Resources', icon: <IconResource size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/student/resources' },
      { resource: 'grades', label: 'My Grades', icon: <IconGrade size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/student/grades' },
      { resource: 'notifications', label: 'Notifications', icon: <IconNotification size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/student/notifications' },
      { resource: 'feedback', label: 'Submit Feedback', icon: <IconFeedback size={18} />, color: '#1E3A5F', bg: '#EFF6FF', path: '/student/feedback' },
    ],
    shortcuts: [
      { label: 'View Class Timetable', path: '/student/timetable', icon: <IconTimetable size={20} color="#1E3A5F" />, desc: 'Check upcoming lecture times' },
      { label: 'Course Assignments', path: '/student/assignments', icon: <IconAssignment size={20} color="#1E3A5F" />, desc: 'Inspect upcoming deadlines' },
      { label: 'Learning Materials', path: '/student/resources', icon: <IconResource size={20} color="#1E3A5F" />, desc: 'Download slides and documents' },
      { label: 'Academic Standing', path: '/student/grades', icon: <IconGrade size={20} color="#1E3A5F" />, desc: 'View published grades & GPA' },
    ],
  },
};

export const ConnectedOverviewPage: React.FC<{ portal: Portal }> = ({ portal }) => {
  const navigate = useNavigate();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const portalConfig = PORTAL_CONFIGS[portal];

  let userName = 'User';
  try {
    const rawSession =
      typeof window !== 'undefined'
        ? localStorage.getItem('echo_user_session') || sessionStorage.getItem('echo_user_session')
        : null;
    if (rawSession) {
      const parsed = JSON.parse(rawSession);
      if (parsed.name) userName = parsed.name;
    }
  } catch {
    // Ignore session parse error
  }

  useEffect(() => {
    let isMounted = true;
    const fetchStats = async () => {
      setLoading(true);
      setError('');
      try {
        const results = await Promise.all(
          portalConfig.metrics.map(async (m) => {
            try {
              const res = await resourceService.list<ApiRecord>(m.resource, 1, 1);
              return [m.resource, res.pagination?.total ?? res.data?.length ?? 0] as const;
            } catch {
              return [m.resource, 0] as const;
            }
          })
        );
        if (isMounted) {
          setCounts(Object.fromEntries(results));
        }
      } catch (caught) {
        if (isMounted) setError(apiErrorMessage(caught));
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    void fetchStats();
    return () => {
      isMounted = false;
    };
  }, [portal, portalConfig]);

  const content = (
    <div className="ent-page">
      <div
        style={{
          background: '#1E3A5F',
          borderRadius: 14,
          padding: '28px 32px',
          color: '#FFFFFF',
          marginBottom: 24,
          position: 'relative',
          overflow: 'hidden',
          boxShadow: '0 4px 16px rgba(30, 58, 95, 0.2)',
        }}
      >
        <div style={{ position: 'relative', zIndex: 2 }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', opacity: 0.7, marginBottom: 6 }}>
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
          </div>
          <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.65rem', lineHeight: 1.25 }}>
            Welcome back, {userName}
          </div>
          <div style={{ fontSize: '0.9rem', opacity: 0.8, marginTop: 6, maxWidth: 650 }}>
            {portalConfig.subtitle}
          </div>
        </div>

        {/* Subtle decorative element */}
        <div
          style={{
            position: 'absolute',
            right: -20,
            top: -40,
            width: 180,
            height: 180,
            borderRadius: '50%',
            background: 'rgba(255, 255, 255, 0.04)',
            pointerEvents: 'none',
          }}
        />
      </div>

      {error && (
        <div style={{ padding: '12px 18px', background: '#FEE2E2', border: '1px solid #FECACA', borderRadius: 10, color: '#B91C1C', marginBottom: 20 }}>
          {error}
        </div>
      )}

      <div style={{ marginBottom: 28 }}>
        <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.15rem', color: 'var(--text-primary)', marginBottom: 14 }}>
          Live System Metrics
        </div>
        <div className="ent-stats-grid">
          {portalConfig.metrics.map((metric) => (
            <div
              key={metric.resource}
              className="ent-stat-card"
              onClick={() => navigate(metric.path)}
              style={{ cursor: 'pointer' }}
            >
              <div className="ent-stat-accent" style={{ background: metric.color }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div className="ent-stat-label">{metric.label}</div>
                  <div className="ent-stat-value" style={{ marginTop: 6 }}>
                    {loading ? '…' : counts[metric.resource] ?? 0}
                  </div>
                </div>
                <div className="ent-stat-icon" style={{ background: metric.bg, color: metric.color, fontSize: 18 }}>
                  {metric.icon}
                </div>
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--brand-primary)', fontWeight: 600, marginTop: 8 }}>
                View Records →
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.15rem', color: 'var(--text-primary)', marginBottom: 14 }}>
          Quick Navigation
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
          {portalConfig.shortcuts.map((sc, idx) => (
            <div
              key={idx}
              onClick={() => navigate(sc.path)}
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: 16,
                padding: 18,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                boxShadow: 'var(--shadow-sm)',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.borderColor = '#D1D5DB';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'none';
                e.currentTarget.style.borderColor = 'var(--border)';
              }}
            >
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 10,
                  background: '#F3F4F6',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 20,
                  flexShrink: 0,
                }}
              >
                {sc.icon}
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{sc.label}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 2 }}>{sc.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  if (portal === 'super_admin') return <SuperAdminLayout title="Dashboard">{content}</SuperAdminLayout>;
  if (portal === 'lecturer') return <LecturerLayout title="Dashboard">{content}</LecturerLayout>;
  if (portal === 'student') return <StudentLayout title="Dashboard">{content}</StudentLayout>;
  return <AdminLayout title="Dashboard">{content}</AdminLayout>;
};
