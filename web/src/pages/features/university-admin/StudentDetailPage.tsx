import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { Tabs } from '../../../components/ui/Tabs';
import { Badge } from '../../../components/ui/Badge';
import { AreaChart } from '../../../components/ui/Charts';
import { IconStudent, IconGrade, IconCheck, IconFileText, IconCalendar } from '../../../components/common/Icons';

export const StudentDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');

  const student = {
    id: id || 'ST-2026-8841',
    name: 'Alex Rivera',
    email: 'alex.rivera@echoclass.edu',
    phone: '+94 77 123 4567',
    avatar: 'AR',
    university: 'EchoTech University',
    faculty: 'Faculty of Computing & Technology',
    department: 'Department of Software Engineering',
    course: 'B.Sc. (Hons) in Software Engineering',
    batch: 'SE Batch 2026',
    classSection: 'SE-3A',
    gpa: '3.84 / 4.0',
    cgpa: '3.79 / 4.0',
    attendance: '94.2%',
    enrolledDate: '2024-09-01',
    status: 'Active',
    address: 'No. 42, Tech Avenue, Colombo 07',
  };

  const attendanceTrend = [
    { label: 'Jan', value: 92 },
    { label: 'Feb', value: 96 },
    { label: 'Mar', value: 94 },
    { label: 'Apr', value: 95 },
    { label: 'May', value: 94 },
  ];

  const tabs = [
    { id: 'overview', label: 'Overview', icon: <IconStudent size={15} /> },
    { id: 'academic', label: 'Academic & Courses', icon: <IconCalendar size={15} /> },
    { id: 'attendance', label: 'Attendance Record', icon: <IconCheck size={15} /> },
    { id: 'assignments', label: 'Assignments & Work', icon: <IconFileText size={15} />, badge: 3 },
    { id: 'grades', label: 'Transcript & Grades', icon: <IconGrade size={15} /> },
  ];

  return (
    <AdminLayout title={`Student Profile — ${student.name}`}>
      <div style={{ padding: '24px 28px' }}>
        {/* Top Breadcrumb & Action */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <button onClick={() => navigate('/admin/students')} style={{ background: 'none', border: 'none', color: '#334155', fontWeight: 700, cursor: 'pointer', fontSize: '0.85rem' }}>
            ← Back to All Students
          </button>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="ent-secondary-btn" onClick={() => alert('Sending notification email...')} style={{ background: '#ffffff', border: '1px solid #eef0f6' }}>
              Send Notification
            </button>
            <button className="ent-primary-btn" onClick={() => navigate(`/admin/students/edit/${student.id}`)}>
              Edit Student Profile
            </button>
          </div>
        </div>

        {/* Header Profile Summary Card */}
        <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 20, padding: 28, boxShadow: '0 4px 20px rgba(100,110,140,0.04)', marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
            <div style={{
              width: 72, height: 72, borderRadius: '50%',
              background: '#374151',
              color: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 800, fontSize: '1.6rem', boxShadow: '0 6px 18px rgba(91,78,245,0.3)', flexShrink: 0,
            }}>
              {student.avatar}
            </div>

            <div style={{ flex: 1, minWidth: 260 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.4rem', color: '#334155' }}>{student.name}</div>
                <Badge variant="success">Student Status: {student.status}</Badge>
                <Badge variant="purple">Registration ID: {student.id}</Badge>
              </div>
              <div style={{ fontSize: '0.85rem', color: '#334155', marginTop: 4 }}>
                {student.course} · <strong>{student.classSection}</strong> ({student.batch})
              </div>
              <div style={{ fontSize: '0.78rem', color: '#334155', marginTop: 2 }}>
                {student.department} · {student.university}
              </div>
            </div>

            {/* Quick Metrics */}
            <div style={{ display: 'flex', gap: 20, padding: '12px 20px', background: '#f8fafc', borderRadius: 14, border: '1px solid #eef0f6' }}>
              <div>
                <div style={{ fontSize: '0.68rem', color: '#334155', textTransform: 'uppercase', fontWeight: 700 }}>Current GPA</div>
                <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.25rem', color: '#334155', marginTop: 2 }}>{student.gpa}</div>
              </div>
              <div style={{ borderLeft: '1px solid #e2e8f0', paddingLeft: 20 }}>
                <div style={{ fontSize: '0.68rem', color: '#334155', textTransform: 'uppercase', fontWeight: 700 }}>Attendance</div>
                <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.25rem', color: '#334155', marginTop: 2 }}>{student.attendance}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} style={{ marginBottom: 24 }} />

        {/* Tab 1: Overview */}
        {activeTab === 'overview' && (
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 24 }}>
            {/* Attendance Trend Chart Card */}
            <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 24, boxShadow: '0 4px 20px rgba(100,110,140,0.03)' }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.05rem', color: '#334155', marginBottom: 4 }}>
                Semester Attendance Trend (%)
              </div>
              <div style={{ fontSize: '0.78rem', color: '#334155', marginBottom: 18 }}>Monthly presence tracking record</div>
              <AreaChart data={attendanceTrend} height={190} color="#334155" gradientId="attGrad" />
            </div>

            {/* Student Personal Info Card */}
            <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 24, boxShadow: '0 4px 20px rgba(100,110,140,0.03)' }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.05rem', color: '#334155', marginBottom: 16 }}>
                Contact & Address Details
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <div style={{ fontSize: '0.7rem', color: '#334155', textTransform: 'uppercase', fontWeight: 700 }}>Email Address</div>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#334155', marginTop: 2 }}>{student.email}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.7rem', color: '#334155', textTransform: 'uppercase', fontWeight: 700 }}>Phone Number</div>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#334155', marginTop: 2 }}>{student.phone}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.7rem', color: '#334155', textTransform: 'uppercase', fontWeight: 700 }}>Residential Address</div>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#334155', marginTop: 2 }}>{student.address}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.7rem', color: '#334155', textTransform: 'uppercase', fontWeight: 700 }}>Enrolled Date</div>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#334155', marginTop: 2 }}>{student.enrolledDate}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Academic Info */}
        {activeTab === 'academic' && (
          <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 24 }}>
            <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.1rem', color: '#334155', marginBottom: 16 }}>
              Enrolled Semester 1 Subjects
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
              {[
                { code: 'SE301', name: 'Software Architecture & Design', lecturer: 'Dr. Smith', credits: 4 },
                { code: 'SE305', name: 'Full-Stack Web Engineering', lecturer: 'Prof. Davis', credits: 4 },
                { code: 'SE308', name: 'Cloud Native Infrastructure', lecturer: 'Dr. Taylor', credits: 3 },
              ].map(sub => (
                <div key={sub.code} style={{ padding: 18, background: '#f8fafc', borderRadius: 14, border: '1px solid #eef0f6' }}>
                  <Badge variant="purple">{sub.code}</Badge>
                  <div style={{ fontWeight: 800, fontSize: '0.95rem', marginTop: 8, color: '#334155' }}>{sub.name}</div>
                  <div style={{ fontSize: '0.75rem', color: '#334155', marginTop: 4 }}>Lecturer: {sub.lecturer} · {sub.credits} Credits</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Attendance */}
        {activeTab === 'attendance' && (
          <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 24 }}>
            <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.1rem', color: '#334155', marginBottom: 16 }}>
              Recent Class Attendance Register
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #eef0f6', textTransform: 'uppercase', fontSize: '0.72rem', color: '#334155' }}>
                  <th style={{ padding: '12px 16px' }}>Date</th>
                  <th style={{ padding: '12px 16px' }}>Subject</th>
                  <th style={{ padding: '12px 16px' }}>Status</th>
                  <th style={{ padding: '12px 16px' }}>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { date: '2026-08-03', subject: 'SE301 Software Architecture', status: 'Present', remarks: 'On time' },
                  { date: '2026-08-01', subject: 'SE305 Full-Stack Engineering', status: 'Present', remarks: 'On time' },
                  { date: '2026-07-28', subject: 'SE301 Software Architecture', status: 'Late', remarks: '10m late' },
                ].map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #f1f3f9' }}>
                    <td style={{ padding: '12px 16px', fontWeight: 700 }}>{row.date}</td>
                    <td style={{ padding: '12px 16px' }}>{row.subject}</td>
                    <td style={{ padding: '12px 16px' }}>
                      <Badge variant={row.status === 'Present' ? 'success' : 'warning'}>{row.status}</Badge>
                    </td>
                    <td style={{ padding: '12px 16px', color: '#334155' }}>{row.remarks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 4: Assignments */}
        {activeTab === 'assignments' && (
          <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 24 }}>
            <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.1rem', color: '#334155', marginBottom: 16 }}>
              Coursework Submissions
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[
                { title: 'Microservices Architecture Design & Domain Analysis', subject: 'SE301', due: '2026-08-10', score: 'Pending Grade', status: 'Submitted' },
                { title: 'Full-Stack REST API Middleware Implementation', subject: 'SE305', due: '2026-07-28', score: '94 / 100 Marks', status: 'Graded' },
              ].map((asg, i) => (
                <div key={i} style={{ padding: 16, background: '#f8fafc', borderRadius: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{asg.title}</div>
                    <div style={{ fontSize: '0.75rem', color: '#334155', marginTop: 2 }}>Subject: {asg.subject} · Due: {asg.due}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 800, color: '#334155', fontSize: '0.9rem' }}>{asg.score}</div>
                    <Badge variant={asg.status === 'Graded' ? 'success' : 'warning'} size="sm" style={{ marginTop: 4 }}>{asg.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 5: Grades */}
        {activeTab === 'grades' && (
          <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 18, padding: 24 }}>
            <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.1rem', color: '#334155', marginBottom: 16 }}>
              Official Grade Transcript
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #eef0f6', textTransform: 'uppercase', fontSize: '0.72rem', color: '#334155' }}>
                  <th style={{ padding: '12px 16px' }}>Subject Code</th>
                  <th style={{ padding: '12px 16px' }}>Subject Title</th>
                  <th style={{ padding: '12px 16px' }}>Weighted Score</th>
                  <th style={{ padding: '12px 16px' }}>Final Grade</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { code: 'SE301', title: 'Software Architecture & Design', score: '92.5%', grade: 'A' },
                  { code: 'SE305', title: 'Full-Stack Web Engineering', score: '94.0%', grade: 'A' },
                ].map((g, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #f1f3f9' }}>
                    <td style={{ padding: '12px 16px', fontWeight: 800, color: '#334155' }}>{g.code}</td>
                    <td style={{ padding: '12px 16px', fontWeight: 600 }}>{g.title}</td>
                    <td style={{ padding: '12px 16px', fontWeight: 700 }}>{g.score}</td>
                    <td style={{ padding: '12px 16px' }}>
                      <Badge variant="success">Grade {g.grade}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};
