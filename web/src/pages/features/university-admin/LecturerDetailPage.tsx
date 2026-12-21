import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { Tabs } from '../../../components/ui/Tabs';
import { Badge } from '../../../components/ui/Badge';
import { IconLecturer, IconUniversity, IconCalendar, IconFeedback} from '../../../components/common/Icons';

export const LecturerDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');

  const lecturer = {
    id: id || 'LEC-2026-904',
    name: 'Dr. Smith',
    email: 'dr.smith@echoclass.edu',
    phone: '+94 71 987 6543',
    avatar: 'DS',
    university: 'EchoTech University',
    faculty: 'Faculty of Computing & Technology',
    department: 'Department of Software Engineering',
    designation: 'Senior Professor & Software Architect',
    qualifications: 'Ph.D. in Software Engineering (MIT), M.Sc. Computing',
    officeLocation: 'Room 408, Tech Block A',
    rating: '4.85 / 5.0',
    totalStudents: 137,
    assignedSubjects: ['SE301 - Software Architecture & Design', 'SE305 - Full-Stack Web Engineering'],
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: <IconLecturer size={15} /> },
    { id: 'classes', label: 'Assigned Classes', icon: <IconUniversity size={15} /> },
    { id: 'timetable', label: 'Teaching Schedule', icon: <IconCalendar size={15} /> },
    { id: 'feedback', label: 'Student Evaluations', icon: <IconFeedback size={15} /> },
  ];

  return (
    <AdminLayout title={`Lecturer Profile — ${lecturer.name}`}>
      <div style={{ padding: '24px 28px' }}>
        {/* Top Navigation */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <button onClick={() => navigate('/admin/lecturers')} style={{ background: 'none', border: 'none', color: '#334155', fontWeight: 700, cursor: 'pointer', fontSize: '0.85rem' }}>
            ← Back to Faculty Roster
          </button>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="ent-secondary-btn" onClick={() => alert('Sending email...')} style={{ background: '#ffffff', border: '1px solid #eef0f6' }}>
              Contact Faculty
            </button>
            <button className="ent-primary-btn" onClick={() => navigate(`/admin/lecturers/edit/${lecturer.id}`)}>
              Edit Appointment
            </button>
          </div>
        </div>

        {/* Profile Summary Card */}
        <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 20, padding: 28, boxShadow: '0 4px 20px rgba(100,110,140,0.04)', marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
            <div style={{
              width: 72, height: 72, borderRadius: '50%',
              background: '#374151',
              color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 800, fontSize: '1.6rem', boxShadow: '0 4px 12px rgba(0,0,0,0.15)', flexShrink: 0,
            }}>
              {lecturer.avatar}
            </div>

            <div style={{ flex: 1, minWidth: 260 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.4rem', color: '#334155' }}>{lecturer.name}</div>
                <Badge variant="purple">{lecturer.id}</Badge>
                <Badge variant="success">Active Faculty Member</Badge>
              </div>
              <div style={{ fontSize: '0.85rem', color: '#334155', fontWeight: 700, marginTop: 4 }}>
                {lecturer.designation}
              </div>
              <div style={{ fontSize: '0.78rem', color: '#334155', marginTop: 2 }}>
                {lecturer.faculty} · {lecturer.department}
              </div>
            </div>

            {/* Quick Stats */}
            <div style={{ display: 'flex', gap: 20, padding: '12px 20px', background: '#f8fafc', borderRadius: 14, border: '1px solid #eef0f6' }}>
              <div>
                <div style={{ fontSize: '0.68rem', color: '#334155', textTransform: 'uppercase', fontWeight: 700 }}>Faculty Rating</div>
                <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.25rem', color: '#334155', marginTop: 2 }}> {lecturer.rating}</div>
              </div>
              <div style={{ borderLeft: '1px solid #e2e8f0', paddingLeft: 20 }}>
                <div style={{ fontSize: '0.68rem', color: '#334155', textTransform: 'uppercase', fontWeight: 700 }}>Students Taught</div>
                <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.25rem', color: '#334155', marginTop: 2 }}>{lecturer.totalStudents}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} style={{ marginBottom: 24 }} />

        {/* Tab 1: Overview */}
        {activeTab === 'overview' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
            <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 24 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.05rem', color: '#334155', marginBottom: 16 }}>
                Academic Qualifications & Appointment
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <div style={{ fontSize: '0.7rem', color: '#334155', textTransform: 'uppercase', fontWeight: 700 }}>Qualifications</div>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#334155', marginTop: 2 }}>{lecturer.qualifications}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.7rem', color: '#334155', textTransform: 'uppercase', fontWeight: 700 }}>Office Location</div>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#334155', marginTop: 2 }}>{lecturer.officeLocation}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.7rem', color: '#334155', textTransform: 'uppercase', fontWeight: 700 }}>University & Department</div>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#334155', marginTop: 2 }}>{lecturer.university} — {lecturer.department}</div>
                </div>
              </div>
            </div>

            <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 24 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.05rem', color: '#334155', marginBottom: 16 }}>
                Faculty Contact Details
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <div style={{ fontSize: '0.7rem', color: '#334155', textTransform: 'uppercase', fontWeight: 700 }}>Official Email</div>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#334155', marginTop: 2 }}>{lecturer.email}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.7rem', color: '#334155', textTransform: 'uppercase', fontWeight: 700 }}>Phone Extension</div>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#334155', marginTop: 2 }}>{lecturer.phone}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Assigned Classes */}
        {activeTab === 'classes' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
            {[
              { code: 'SE301', name: 'Software Architecture & Design', batch: 'SE Batch 2026', class: 'SE-3A', students: 45, att: '93.8%' },
              { code: 'SE301', name: 'Software Architecture & Design', batch: 'SE Batch 2026', class: 'SE-3B', students: 42, att: '91.2%' },
              { code: 'SE305', name: 'Full-Stack Web Engineering', batch: 'SE Batch 2025', class: 'SE-4A', students: 50, att: '96.0%' },
            ].map((c, i) => (
              <div key={i} style={{ padding: 18, background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 16 }}>
                <Badge variant="purple">{c.code}</Badge>
                <div style={{ fontWeight: 800, fontSize: '0.95rem', marginTop: 8, color: '#334155' }}>{c.name}</div>
                <div style={{ fontSize: '0.75rem', color: '#334155', marginTop: 4 }}>Class: <strong>{c.class}</strong> ({c.batch})</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginTop: 12, paddingTop: 10, borderTop: '1px solid #f1f3f9' }}>
                  <span>Enrolled: <strong>{c.students} Students</strong></span>
                  <span style={{ color: '#334155', fontWeight: 700 }}>{c.att} Att.</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Tab 3: Schedule */}
        {activeTab === 'timetable' && (
          <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 24 }}>
            <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.1rem', color: '#334155', marginBottom: 16 }}>
              Weekly Teaching Matrix
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #eef0f6', textTransform: 'uppercase', fontSize: '0.72rem', color: '#334155' }}>
                  <th style={{ padding: '12px 16px' }}>Day & Time</th>
                  <th style={{ padding: '12px 16px' }}>Subject</th>
                  <th style={{ padding: '12px 16px' }}>Class</th>
                  <th style={{ padding: '12px 16px' }}>Location</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { day: 'Monday 08:30 - 10:30', subject: 'SE301 Software Architecture', class: 'SE-3A', room: 'Lab 304 (Tech Block A)' },
                  { day: 'Monday 13:30 - 15:30', subject: 'SE301 Software Architecture', class: 'SE-3B', room: 'Lab 304 (Tech Block A)' },
                  { day: 'Friday 09:00 - 12:00', subject: 'SE305 Full-Stack Engineering', class: 'SE-4A', room: 'Lab 401 (Tech Block A)' },
                ].map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #f1f3f9' }}>
                    <td style={{ padding: '12px 16px', fontWeight: 700, color: '#334155' }}>{row.day}</td>
                    <td style={{ padding: '12px 16px', fontWeight: 600 }}>{row.subject}</td>
                    <td style={{ padding: '12px 16px' }}><Badge variant="purple">{row.class}</Badge></td>
                    <td style={{ padding: '12px 16px', color: '#334155' }}>{row.room}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 4: Evaluations */}
        {activeTab === 'feedback' && (
          <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 24 }}>
            <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.1rem', color: '#334155', marginBottom: 16 }}>
              Student Evaluation Comments (Identity Protected)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[
                { subject: 'SE301 Software Architecture & Design', comment: 'Dr. Smith explains complex microservice architectural patterns exceptionally well. The C4 diagram labs were super practical!', rating: 5, date: '2026-08-01' },
                { subject: 'SE305 Full-Stack Web Engineering', comment: 'Excellent lecture sessions and code walkthroughs. Very supportive during lab practicals.', rating: 5, date: '2026-07-25' },
              ].map((fb, i) => (
                <div key={i} style={{ padding: 16, background: '#f8fafc', borderRadius: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>{fb.subject}</span>
                    <span style={{ color: '#334155', fontWeight: 700 }}>{''.repeat(fb.rating)}</span>
                  </div>
                  <div style={{ fontSize: '0.83rem', color: '#334155', marginTop: 4 }}>"{fb.comment}"</div>
                  <div style={{ fontSize: '0.7rem', color: '#334155', marginTop: 6 }}>Submitted: {fb.date}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};
