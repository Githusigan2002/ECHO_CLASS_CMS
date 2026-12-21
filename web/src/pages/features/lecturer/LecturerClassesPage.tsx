import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LecturerLayout } from '../../../layouts/LecturerLayout';
import { lecturerPortalDataService, type LecturerClass } from '../../../services/lecturerPortalDataService';
import { IconCheck, IconFileText, IconBook, IconGrade } from '../../../components/common/Icons';

export const LecturerClassesPage: React.FC = () => {
  const navigate = useNavigate();
  const [classes] = useState<LecturerClass[]>(() => lecturerPortalDataService.getClasses());

  return (
    <LecturerLayout title="My Assigned Classes">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Lecturer Console</span><span className="ent-breadcrumb-sep">›</span>
              <span>My Classes</span>
            </div>
            <div className="ent-page-title">Assigned Classes & Cohorts</div>
            <div className="ent-page-subtitle">Manage class sections, student rosters, attendance tracking, and coursework assignments</div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20 }}>
          {classes.map(c => (
            <div key={c.id} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 22, boxShadow: 'var(--shadow-xs)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                  <div>
                    <span className="ent-badge ent-badge-info" style={{ fontWeight: 800 }}>{c.subjectCode}</span>
                    <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.1rem', color: 'var(--text-primary)', marginTop: 4 }}>{c.subjectName}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Class Section: <strong>{c.className}</strong> ({c.batch})</div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, margin: '16px 0', padding: 14, background: 'var(--bg-element)', borderRadius: 10 }}>
                  <div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Enrolled Students</div>
                    <div style={{ fontWeight: 800, fontSize: '1rem', color: '#334155', marginTop: 2 }}>{c.totalStudents} Students</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Avg Attendance</div>
                    <div style={{ fontWeight: 800, fontSize: '1rem', color: '#334155', marginTop: 2 }}>{c.attendancePercentage}%</div>
                  </div>
                  <div style={{ gridColumn: '1 / -1', marginTop: 4 }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Next Teaching Session</div>
                    <div style={{ fontWeight: 700, fontSize: '0.83rem', color: 'var(--text-primary)', marginTop: 2 }}>{c.nextSession} · {c.room} ({c.building})</div>
                  </div>
                </div>
              </div>

              {/* Shortcuts */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                <button
                  onClick={() => navigate('/lecturer/attendance')}
                  style={{ padding: '6px 0', background: 'var(--bg-element)', border: '1px solid var(--border)', borderRadius: 6, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, cursor: 'pointer' }}
                  title="Mark Attendance"
                >
                  <IconCheck size={14} />
                  <span style={{ fontSize: '0.65rem', fontWeight: 600 }}>Attend</span>
                </button>
                <button
                  onClick={() => navigate('/lecturer/assignments')}
                  style={{ padding: '6px 0', background: 'var(--bg-element)', border: '1px solid var(--border)', borderRadius: 6, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, cursor: 'pointer' }}
                  title="Create Assignment"
                >
                  <IconFileText size={14} />
                  <span style={{ fontSize: '0.65rem', fontWeight: 600 }}>Task</span>
                </button>
                <button
                  onClick={() => navigate('/lecturer/resources')}
                  style={{ padding: '6px 0', background: 'var(--bg-element)', border: '1px solid var(--border)', borderRadius: 6, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, cursor: 'pointer' }}
                  title="Upload Resources"
                >
                  <IconBook size={14} />
                  <span style={{ fontSize: '0.65rem', fontWeight: 600 }}>Upload</span>
                </button>
                <button
                  onClick={() => navigate('/lecturer/grades')}
                  style={{ padding: '6px 0', background: 'var(--bg-element)', border: '1px solid var(--border)', borderRadius: 6, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, cursor: 'pointer' }}
                  title="View Gradebook"
                >
                  <IconGrade size={14} />
                  <span style={{ fontSize: '0.65rem', fontWeight: 600 }}>Grades</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </LecturerLayout>
  );
};
