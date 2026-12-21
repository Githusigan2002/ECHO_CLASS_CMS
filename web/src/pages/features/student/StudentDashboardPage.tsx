import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { StudentLayout } from '../../../layouts/StudentLayout';
import { studentPortalDataService } from '../../../services/studentPortalDataService';
import {
  IconCalendar, IconCheck, IconFileText, IconGrade,
  IconBook, IconPlus} from '../../../components/common/Icons';

export const StudentDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const profile     = useMemo(() => studentPortalDataService.getProfile(), []);
  const timetable   = useMemo(() => studentPortalDataService.getTimetable(), []);
  const assignments = useMemo(() => studentPortalDataService.getAssignments(), []);
  const grades      = useMemo(() => studentPortalDataService.getGrades(), []);
  useMemo(() => studentPortalDataService.getResources(), []);

  const todayClasses      = timetable.filter(t => t.day === 'Monday'); // Demo day Monday
  const pendingAssignments = assignments.filter(a => a.status === 'Pending');

  const kpis = [
    { label: "Today's Classes", value: `${todayClasses.length} Sessions`, color: '#334155', bg: '#f1f5f9', icon: <IconCalendar size={18} />, sub: 'Next class at 08:30', path: '/student/timetable' },
    { label: 'Attendance Score', value: `${profile.attendancePercentage}%`, color: '#334155', bg: '#f1f5f9', icon: <IconCheck size={18} />, sub: 'Above 80% threshold', path: '/student/attendance' },
    { label: 'Pending Assignments', value: `${pendingAssignments.length} Pending`, color: '#334155', bg: '#f1f5f9', icon: <IconFileText size={18} />, sub: 'Due this week', path: '/student/assignments' },
    { label: 'Current GPA', value: `${profile.gpa} / 4.0`, color: '#334155', bg: '#f1f5f9', icon: <IconGrade size={18} />, sub: `CGPA: ${profile.cgpa}`, path: '/student/grades' },
  ];

  return (
    <StudentLayout title="Student Academic Dashboard">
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
                STUDENT ACADEMIC PORTAL
              </span>
              <span className="ent-badge" style={{ background: 'rgba(34,197,94,0.2)', color: '#334155', fontSize: '0.7rem' }}>
                Good Standing
              </span>
            </div>
            <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.4rem' }}>
              Welcome back, {profile.name}!
            </div>
            <div style={{ fontSize: '0.8rem', color: '#334155', marginTop: 2 }}>
              {profile.course} · {profile.batch} · {profile.university}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="ent-secondary-btn" onClick={() => navigate('/student/resources')} style={{ background: 'rgba(255,255,255,0.1)', color: '#334155', border: '1px solid rgba(255,255,255,0.2)' }}>
              <IconBook size={14} /> View Resources
            </button>
            <button className="ent-primary-btn" onClick={() => navigate('/student/assignments')} style={{ background: '#2563eb' }}>
              <IconPlus size={14} /> Submit Coursework
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 24 }}>
          {kpis.map(kpi => (
            <div key={kpi.label} className="ent-stat-card" onClick={() => navigate(kpi.path)} style={{ cursor: 'pointer', padding: 18 }}>
              <div className="ent-stat-accent" style={{ background: kpi.color }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div className="ent-stat-label">{kpi.label}</div>
                  <div className="ent-stat-value" style={{ marginTop: 6, fontSize: '1.4rem' }}>{kpi.value}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>{kpi.sub}</div>
                </div>
                <div className="ent-stat-icon" style={{ background: kpi.bg }}>{kpi.icon}</div>
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20, marginBottom: 24 }}>
          {/* Today's Timetable */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                  Today's Lecture & Lab Schedule
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Monday class sessions and assigned lecture halls
                </div>
              </div>
              <button className="ent-secondary-btn" onClick={() => navigate('/student/timetable')}>
                Full Timetable →
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {todayClasses.map(session => (
                <div key={session.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', background: 'var(--bg-element)', borderRadius: 10, borderLeft: '3px solid #2563eb' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{session.subjectCode} — {session.subjectName}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>
                      {session.lecturerName} · {session.classroom} ({session.building})
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 800, fontSize: '0.85rem', color: '#334155' }}>{session.startTime} - {session.endTime}</div>
                    <span className="ent-badge ent-badge-info" style={{ fontSize: '0.65rem', marginTop: 2 }}>{session.classType}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Actions & Calendar */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Quick Actions Widget */}
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 20 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: 12 }}>
                Quick Academic Actions
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button onClick={() => navigate('/student/timetable')} style={{ padding: 12, background: 'var(--bg-element)', border: '1px solid var(--border)', borderRadius: 8, textAlign: 'center', cursor: 'pointer' }}>
                  <IconCalendar size={18} />
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, marginTop: 4 }}>Timetable</div>
                </button>
                <button onClick={() => navigate('/student/assignments')} style={{ padding: 12, background: 'var(--bg-element)', border: '1px solid var(--border)', borderRadius: 8, textAlign: 'center', cursor: 'pointer' }}>
                  <IconFileText size={18} />
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, marginTop: 4 }}>Submissions</div>
                </button>
                <button onClick={() => navigate('/student/resources')} style={{ padding: 12, background: 'var(--bg-element)', border: '1px solid var(--border)', borderRadius: 8, textAlign: 'center', cursor: 'pointer' }}>
                  <IconBook size={18} />
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, marginTop: 4 }}>Downloads</div>
                </button>
                <button onClick={() => navigate('/student/grades')} style={{ padding: 12, background: 'var(--bg-element)', border: '1px solid var(--border)', borderRadius: 8, textAlign: 'center', cursor: 'pointer' }}>
                  <IconGrade size={18} />
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, marginTop: 4 }}>Grades</div>
                </button>
              </div>
            </div>

            {/* Attendance Meter */}
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 20 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', marginBottom: 8 }}>
                Attendance Status
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>Overall Attendance</span>
                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#334155' }}>{profile.attendancePercentage}%</span>
              </div>
              <div style={{ width: '100%', height: 8, background: 'var(--bg-element)', borderRadius: 4 }}>
                <div style={{ width: `${profile.attendancePercentage}%`, height: '100%', background: '#16a34a', borderRadius: 4 }} />
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          {/* Upcoming Deadlines */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                Upcoming Coursework Deadlines
              </div>
              <button className="ent-secondary-btn" onClick={() => navigate('/student/assignments')}>View All</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {pendingAssignments.map(asg => (
                <div key={asg.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', background: 'var(--bg-element)', borderRadius: 10 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>{asg.title}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{asg.subjectCode} · Due {asg.dueDate}</div>
                  </div>
                  <button className="ent-primary-btn" onClick={() => navigate('/student/assignments')} style={{ fontSize: '0.72rem', padding: '4px 10px', background: '#2563eb' }}>
                    Submit
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Grades */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                Semester Grade Performance
              </div>
              <button className="ent-secondary-btn" onClick={() => navigate('/student/grades')}>Grade Transcript</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {grades.slice(0, 3).map(g => (
                <div key={g.subjectCode} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', background: 'var(--bg-element)', borderRadius: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>{g.subjectCode} — {g.subjectName}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Score: {g.examScore}% · Credits: {g.credits}</div>
                  </div>
                  <span className="ent-badge ent-badge-active" style={{ fontSize: '0.8rem', fontWeight: 800 }}>
                    Grade {g.finalGrade}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </StudentLayout>
  );
};
