import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { studentService } from '../../../services/studentService';
import { lecturerService } from '../../../services/lecturerService';
import { adminDataService } from '../../../services/adminDataService';
import {
  IconStudent, IconLecturer, IconDepartment, IconCourse,
  IconSubject, IconClass, IconAttendance, IconAssignment,
  IconAnnouncement, IconHarassment, IconPlus
} from '../../../components/common/Icons';

const MiniBarChart: React.FC<{ data: number[]; color: string; height?: number }> = ({ data, color, height = 48 }) => {
  const max = Math.max(...data);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height }}>
      {data.map((v, i) => (
        <div
          key={i}
          style={{
            flex: 1,
            height: `${(v / max) * 100}%`,
            background: color,
            borderRadius: '3px 3px 0 0',
            opacity: i === data.length - 1 ? 1 : 0.4 + (i / data.length) * 0.5,
            transition: 'height 0.5s ease',
          }}
        />
      ))}
    </div>
  );
};

const AttendanceRing: React.FC<{ value: number }> = ({ value }) => {
  const r = 32;
  const circ = 2 * Math.PI * r;
  const dash = (value / 100) * circ;
  return (
    <svg width={80} height={80} viewBox="0 0 80 80">
      <circle cx={40} cy={40} r={r} fill="none" stroke="var(--bg-element)" strokeWidth={8} />
      <circle
        cx={40} cy={40} r={r} fill="none"
        stroke="#10b981" strokeWidth={8}
        strokeDasharray={`${dash} ${circ - dash}`}
        strokeLinecap="round"
        transform="rotate(-90 40 40)"
      />
      <text x={40} y={40} dominantBaseline="middle" textAnchor="middle"
        style={{ fontSize: 13, fontWeight: 700, fill: 'var(--text-primary)', fontFamily: 'Outfit' }}>
        {value}%
      </text>
    </svg>
  );
};

export const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [students, setStudents] = React.useState<Awaited<ReturnType<typeof studentService.getStudents>>>([]);
  const [lecturers, setLecturers] = React.useState<Awaited<ReturnType<typeof lecturerService.getLecturers>>>([]);
  React.useEffect(() => {
    void Promise.all([studentService.getStudents(), lecturerService.getLecturers()]).then(([studentData, lecturerData]) => {
      setStudents(studentData); setLecturers(lecturerData);
    });
  }, []);
  const courses   = React.useMemo(() => adminDataService.getCourses(), []);
  const subjects  = React.useMemo(() => adminDataService.getSubjects(), []);
  const classes   = React.useMemo(() => adminDataService.getClasses(), []);
  const attendance = React.useMemo(() => adminDataService.getAttendance(), []);
  const assignments = React.useMemo(() => adminDataService.getAssignments(), []);
  const timetable = React.useMemo(() => adminDataService.getTimetable(), []);
  const notifications = React.useMemo(() => adminDataService.getNotifications(), []);

  const activeStudents  = students.filter(s => s.status === 'Active').length;
  const activeLecturers = lecturers.filter(l => l.status === 'Active').length;
  const avgAttendance   = attendance.length
    ? Math.round(attendance.reduce((a, r) => a + (r.presentCount / r.totalStudents) * 100, 0) / attendance.length)
    : 87;
  const submissionRate  = assignments.length
    ? Math.round(assignments.reduce((a, x) => a + (x.totalSubmissions > 0 ? (x.totalGraded / x.totalSubmissions) * 100 : 0), 0) / assignments.length)
    : 72;

  const kpis = [
    { label: 'Total Students',   value: students.length,   icon: <IconStudent size={18} />,   color: '#334155', bg: '#f1f5f9',  trend: `${activeStudents} active`, path: '/admin/students' },
    { label: 'Total Lecturers',  value: lecturers.length,  icon: <IconLecturer size={18} />,  color: '#334155', bg: '#f1f5f9', trend: `${activeLecturers} active`, path: '/admin/lecturers' },
    { label: 'Departments',      value: 4,                 icon: <IconDepartment size={18} />,color: '#334155', bg: '#f1f5f9',   trend: '2 Faculties',              path: '/admin/departments' },
    { label: 'Courses',          value: courses.length,    icon: <IconCourse size={18} />,    color: '#334155', bg: '#f1f5f9',  trend: '4 Programs',               path: '/admin/courses' },
    { label: 'Subjects',         value: subjects.length,   icon: <IconSubject size={18} />,   color: '#334155', bg: '#f1f5f9',  trend: 'Semester 1 & 2',           path: '/admin/subjects' },
    { label: 'Active Classes',   value: classes.filter(c => c.status === 'Ongoing').length, icon: <IconClass size={18} />, color: '#334155', bg: '#f1f5f9', trend: 'Live sessions',    path: '/admin/classes' },
    { label: 'Attendance Rate',  value: `${avgAttendance}%`,  icon: <IconAttendance size={18} />, color: '#334155', bg: '#f1f5f9', trend: 'This week',           path: '/admin/attendance' },
    { label: 'Submission Rate',  value: `${submissionRate}%`, icon: <IconAssignment size={18} />, color: '#334155', bg: '#f1f5f9', trend: 'Assignment avg',       path: '/admin/assignments' },
  ];

  const enrollmentData = [68, 72, 80, 85, 90, 94, students.length];
  const attendanceData = [82, 86, 84, 89, 87, 91, avgAttendance];

  const today = new Date();
  const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const todayName = days[today.getDay()] as 'Monday'|'Tuesday'|'Wednesday'|'Thursday'|'Friday';
  const todaySlots = timetable.filter(s => s.day === todayName);

  const recentActivity = [
    { text: 'Alex Johnson enrolled in BSc Software Engineering', time: '5m ago', icon: <IconStudent size={14} />, color: '#334155' },
    { text: 'Dr. Robert Smith updated CS301 syllabus', time: '28m ago', icon: <IconLecturer size={14} />, color: '#334155' },
    { text: 'Attendance logged for LEC-CS301-A (99.1% accuracy)', time: '1h ago', icon: <IconAttendance size={14} />, color: '#334155' },
    { text: 'Capstone Exhibition 2026 announcement published', time: '3h ago', icon: <IconAnnouncement size={14} />, color: '#334155' },
    { text: 'New harassment report submitted — under review', time: '5h ago', icon: <IconHarassment size={14} />, color: '#334155' },
  ];

  return (
    <AdminLayout title="Dashboard">
      <div className="ent-page">
        <div className="ent-page-header" style={{ marginBottom: 28 }}>
          <div>
            <div className="ent-page-title">University Dashboard</div>
            <div className="ent-page-subtitle">EchoTech University · Academic Year 2025/2026 · Semester 1</div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="ent-secondary-btn" onClick={() => navigate('/admin/students/add')}>
              <IconPlus size={14} /> Add Student
            </button>
            <button className="ent-primary-btn" onClick={() => navigate('/admin/announcements')}>
              <IconAnnouncement size={14} /> Publish Announcement
            </button>
          </div>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 16,
          marginBottom: 24,
        }}>
          {kpis.map((kpi) => (
            <div
              key={kpi.label}
              className="ent-stat-card"
              onClick={() => navigate(kpi.path)}
              style={{ cursor: 'pointer' }}
            >
              <div className="ent-stat-accent" style={{ background: kpi.color }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div className="ent-stat-label">{kpi.label}</div>
                  <div className="ent-stat-value" style={{ marginTop: 6 }}>{kpi.value}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 4 }}>{kpi.trend}</div>
                </div>
                <div className="ent-stat-icon" style={{ background: kpi.bg, color: kpi.color, fontSize: 18 }}>
                  {kpi.icon}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 280px', gap: 16, marginBottom: 24 }}>
          {/* Enrollment Chart */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>Student Enrollment</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Last 7 months trend</div>
              </div>
              <span className="ent-badge ent-badge-active">↑ +12.4%</span>
            </div>
            <MiniBarChart data={enrollmentData} color="#334155" height={80} />
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
              {['Feb','Mar','Apr','May','Jun','Jul','Aug'].map(m => (
                <span key={m} style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{m}</span>
              ))}
            </div>
          </div>

          {/* Attendance Chart */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>Attendance Analytics</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Weekly attendance rate %</div>
              </div>
              <span className="ent-badge ent-badge-active">● Live</span>
            </div>
            <MiniBarChart data={attendanceData} color="#334155" height={80} />
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
              {['W1','W2','W3','W4','W5','W6','W7'].map(w => (
                <span key={w} style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{w}</span>
              ))}
            </div>
          </div>

          {/* Attendance Ring */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 20, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: 4, textAlign: 'center' }}>
              Overall Rate
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 16, textAlign: 'center' }}>
              Semester average
            </div>
            <AttendanceRing value={avgAttendance} />
            <div style={{ marginTop: 14, display: 'flex', gap: 16 }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#334155' }}>{avgAttendance}%</div>
                <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>Attendance</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#334155' }}>{submissionRate}%</div>
                <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>Submissions</div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
          {/* Today's Timetable */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                Today's Timetable
              </div>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{todayName || 'Mon'}</span>
            </div>
            {todaySlots.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                No classes scheduled today
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {todaySlots.map(slot => (
                  <div key={slot.id} style={{
                    display: 'flex', gap: 10, padding: 10,
                    background: 'var(--bg-element)', borderRadius: 8,
                    borderLeft: '3px solid #6366f1',
                  }}>
                    <div style={{ fontSize: '0.72rem', color: '#334155', fontWeight: 600, whiteSpace: 'nowrap', minWidth: 80 }}>
                      {slot.timeSlot}
                    </div>
                    <div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>{slot.subjectTitle}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{slot.room} · {slot.lecturer}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {/* Fallback slots when no today data */}
            {todaySlots.length === 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[
                  { time: '09:00–11:00', subject: 'Web Systems Architecture', room: 'Aud. 101', lec: 'Dr. Smith' },
                  { time: '11:30–13:30', subject: 'Machine Learning Lab', room: 'AI Lab 304', lec: 'Prof. Vance' },
                  { time: '14:00–16:00', subject: 'Network Security', room: 'Tech Lab 202', lec: 'Ms. Oswald' },
                ].map((s, i) => (
                  <div key={i} style={{
                    display: 'flex', gap: 10, padding: 10,
                    background: 'var(--bg-element)', borderRadius: 8,
                    borderLeft: `3px solid ${i === 0 ? '#6366f1' : i === 1 ? '#10b981' : '#f59e0b'}`,
                  }}>
                    <div style={{ fontSize: '0.72rem', color: i === 0 ? '#6366f1' : i === 1 ? '#10b981' : '#f59e0b', fontWeight: 600, whiteSpace: 'nowrap', minWidth: 80 }}>
                      {s.time}
                    </div>
                    <div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>{s.subject}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{s.room} · {s.lec}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Activity */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                Recent Activity
              </div>
              <span className="ent-badge ent-badge-active" style={{ fontSize: '0.65rem' }}>● Live</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {recentActivity.map((act, i) => (
                <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <div style={{
                    width: 32, height: 32, borderRadius: '50%',
                    background: `${act.color}15`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 14, flexShrink: 0,
                  }}>
                    {act.icon}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-primary)', lineHeight: 1.3 }}>
                      {act.text}
                    </div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: 2 }}>{act.time}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Notifications */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                Notifications
              </div>
              <button
                onClick={() => navigate('/admin/notifications')}
                style={{ fontSize: '0.72rem', color: '#334155', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
              >
                View all →
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {notifications.slice(0, 4).map(n => (
                <div key={n.id} style={{
                  padding: 10, borderRadius: 8,
                  background: n.read ? 'transparent' : 'rgba(99,102,241,0.05)',
                  border: `1px solid ${n.read ? 'transparent' : 'rgba(99,102,241,0.1)'}`,
                  cursor: 'pointer',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: n.read ? 500 : 700, color: 'var(--text-primary)' }}>
                      {!n.read && <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#6366f1', display: 'inline-block', marginRight: 6 }} />}
                      {n.title}
                    </span>
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', marginLeft: 8 }}>{n.time}</span>
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', lineHeight: 1.3 }}>{n.message}</div>
                </div>
              ))}
              {notifications.length === 0 && (
                <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                  No new notifications
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};
