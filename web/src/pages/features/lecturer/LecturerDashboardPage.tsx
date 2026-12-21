import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { LecturerLayout } from '../../../layouts/LecturerLayout';
import { lecturerPortalDataService } from '../../../services/lecturerPortalDataService';
import {
  IconCalendar, IconUniversity, IconStudent, IconFileText,
  IconBook, IconCheck, IconPlus, IconGrade} from '../../../components/common/Icons';

export const LecturerDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const profile = useMemo(() => lecturerPortalDataService.getProfile(), []);
  const classes = useMemo(() => lecturerPortalDataService.getClasses(), []);
  const timetable = useMemo(() => lecturerPortalDataService.getTimetable(), []);
  useMemo(() => lecturerPortalDataService.getAssignments(), []);
  const submissions = useMemo(() => lecturerPortalDataService.getSubmissions(), []);

  const todayClasses = timetable.filter(t => t.day === 'Monday');
  const totalStudents = classes.reduce((acc, c) => acc + c.totalStudents, 0);
  const pendingGradingCount = submissions.filter(s => s.status === 'Pending').length;

  const kpis = [
    { label: "Today's Classes", value: `${todayClasses.length} Sessions`, color: '#334155', cardBg: '#f8fafc', iconBg: '#334155', icon: <IconCalendar size={18} />, sub: 'Next class at 08:30', path: '/lecturer/timetable' },
    { label: 'Assigned Subjects', value: `${classes.length} Subjects`, color: '#334155', cardBg: '#f8fafc', iconBg: '#334155', icon: <IconUniversity size={18} />, sub: '3 Class Sections', path: '/lecturer/classes' },
    { label: 'Total Enrolled Students', value: `${totalStudents} Students`, color: '#334155', cardBg: '#f8fafc', iconBg: '#334155', icon: <IconStudent size={18} />, sub: 'Across 2 Batches', path: '/lecturer/performance' },
    { label: 'Pending Assignment Grading', value: `${pendingGradingCount} Pending`, color: '#334155', cardBg: '#f8fafc', iconBg: '#334155', icon: <IconFileText size={18} />, sub: 'Review required', path: '/lecturer/assignments' },
  ];

  return (
    <LecturerLayout title="Faculty Academic Console">
      <div style={{ padding: '24px 28px' }}>
        {/* Banner */}
        <div style={{
          background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
          borderRadius: 16, padding: '22px 28px', color: '#334155', marginBottom: 24,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          boxShadow: 'var(--shadow-md)', border: '1px solid rgba(255,255,255,0.08)'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span className="ent-badge" style={{ background: 'rgba(37,99,235,0.3)', color: '#334155', fontSize: '0.7rem' }}>
                FACULTY DASHBOARD
              </span>
              <span className="ent-badge" style={{ background: 'rgba(34,197,94,0.2)', color: '#334155', fontSize: '0.7rem' }}>
                Semester 1 Active
              </span>
            </div>
            <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.4rem' }}>
              Welcome back, {profile.name}!
            </div>
            <div style={{ fontSize: '0.8rem', color: '#334155', marginTop: 2 }}>
              {profile.designation} · {profile.department} · {profile.university}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="ent-secondary-btn" onClick={() => navigate('/lecturer/attendance')} style={{ background: 'rgba(255,255,255,0.1)', color: '#334155', border: '1px solid rgba(255,255,255,0.2)' }}>
              <IconCheck size={14} /> Mark Attendance
            </button>
            <button className="ent-primary-btn" onClick={() => navigate('/lecturer/assignments')} style={{ background: '#2563eb' }}>
              <IconPlus size={14} /> Create Assignment
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 24 }}>
          {kpis.map(kpi => (
            <div
              key={kpi.label}
              onClick={() => navigate(kpi.path)}
              style={{
                background: kpi.cardBg,
                borderRadius: 18,
                padding: '20px 22px',
                cursor: 'pointer',
                border: '1px solid #eef0f6',
                boxShadow: '0 4px 16px rgba(100,110,140,0.04)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                transition: 'transform 0.15s ease, boxShadow 0.15s ease',
              }}
            >
              <div>
                <div style={{ fontSize: '0.78rem', color: '#334155', fontWeight: 600 }}>{kpi.label}</div>
                <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.6rem', color: '#334155', marginTop: 4 }}>{kpi.value}</div>
                <div style={{ fontSize: '0.72rem', color: '#334155', fontWeight: 700, marginTop: 4 }}>↑ {kpi.sub}</div>
              </div>
              <div style={{
                width: 44, height: 44, borderRadius: 14, background: kpi.iconBg,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: `0 6px 16px ${kpi.iconBg}55`, flexShrink: 0,
              }}>
                {kpi.icon}
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20, marginBottom: 24 }}>
          {/* Today's Schedule */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                  Today's Faculty Teaching Schedule
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Assigned lecture sessions for Monday
                </div>
              </div>
              <button className="ent-secondary-btn" onClick={() => navigate('/lecturer/timetable')}>Full Timetable →</button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {todayClasses.map(session => (
                <div key={session.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', background: 'var(--bg-element)', borderRadius: 10, borderLeft: '3px solid #2563eb' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{session.subjectCode} — {session.subjectName}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>
                      Class: <strong>{session.className}</strong> ({session.batch}) · {session.room} ({session.building})
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 800, fontSize: '0.85rem', color: '#334155' }}>{session.startTime} - {session.endTime}</div>
                    <button onClick={() => navigate('/lecturer/attendance')} style={{ padding: '3px 8px', background: '#16a34a', color: '#334155', border: 'none', borderRadius: 6, fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer', marginTop: 4 }}>
                      Mark Attendance
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Actions Shortcuts */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 20 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: 12 }}>
                Quick Faculty Actions
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button onClick={() => navigate('/lecturer/attendance')} style={{ padding: 12, background: 'var(--bg-element)', border: '1px solid var(--border)', borderRadius: 8, textAlign: 'center', cursor: 'pointer' }}>
                  <IconCheck size={18} />
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, marginTop: 4 }}>Attendance</div>
                </button>
                <button onClick={() => navigate('/lecturer/assignments')} style={{ padding: 12, background: 'var(--bg-element)', border: '1px solid var(--border)', borderRadius: 8, textAlign: 'center', cursor: 'pointer' }}>
                  <IconFileText size={18} />
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, marginTop: 4 }}>Assignment</div>
                </button>
                <button onClick={() => navigate('/lecturer/resources')} style={{ padding: 12, background: 'var(--bg-element)', border: '1px solid var(--border)', borderRadius: 8, textAlign: 'center', cursor: 'pointer' }}>
                  <IconBook size={18} />
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, marginTop: 4 }}>Upload File</div>
                </button>
                <button onClick={() => navigate('/lecturer/grades')} style={{ padding: 12, background: 'var(--bg-element)', border: '1px solid var(--border)', borderRadius: 8, textAlign: 'center', cursor: 'pointer' }}>
                  <IconGrade size={18} />
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, marginTop: 4 }}>Gradebook</div>
                </button>
              </div>
            </div>

            {/* Submissions Queue Preview */}
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>
                  Grading Queue
                </div>
                <span className="ent-badge ent-badge-inactive">{submissions.filter(s => s.status === 'Pending').length} Pending</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {submissions.filter(s => s.status === 'Pending').map(sub => (
                  <div key={sub.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', background: 'var(--bg-element)', borderRadius: 6 }}>
                    <div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>{sub.studentName}</div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{sub.submittedFile}</div>
                    </div>
                    <button onClick={() => navigate('/lecturer/assignments')} style={{ padding: '3px 8px', background: '#2563eb', color: '#334155', border: 'none', borderRadius: 4, fontSize: '0.7rem', cursor: 'pointer' }}>
                      Grade
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
              Assigned Class Sections
            </div>
            <button className="ent-secondary-btn" onClick={() => navigate('/lecturer/classes')}>Manage Classes →</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
            {classes.map(c => (
              <div key={c.id} style={{ padding: 18, background: 'var(--bg-element)', borderRadius: 12, border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                  <div>
                    <span className="ent-badge ent-badge-info" style={{ fontWeight: 700 }}>{c.subjectCode}</span>
                    <div style={{ fontWeight: 800, fontSize: '0.95rem', marginTop: 4 }}>{c.subjectName}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Class: {c.className} ({c.batch})</div>
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                  <span>Enrolled: <strong>{c.totalStudents} Students</strong></span>
                  <span style={{ color: '#334155', fontWeight: 700 }}>{c.attendancePercentage}% Attendance</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </LecturerLayout>
  );
};
