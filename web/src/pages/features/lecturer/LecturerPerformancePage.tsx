import React from 'react';
import { LecturerLayout } from '../../../layouts/LecturerLayout';
import { IconLecturer, IconCheck, IconStudent, IconGrade } from '../../../components/common/Icons';

export const LecturerPerformancePage: React.FC = () => {
  return (
    <LecturerLayout title="Student Performance Analytics">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Lecturer Console</span><span className="ent-breadcrumb-sep">›</span>
              <span>Student Performance</span>
            </div>
            <div className="ent-page-title">Cohort Academic Analytics & At-Risk Insights</div>
            <div className="ent-page-subtitle">Track grade distributions, assignment completion rates, attendance trends, and identify at-risk students</div>
          </div>
        </div>

        {/* Top KPIs */}
        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 24 }}>
          {[
            { label: 'Class Average Score', value: '88.4%', color: '#334155', bg: '#f1f5f9', icon: <IconGrade size={18} />, sub: 'A- Grade Average' },
            { label: 'Assignment Completion', value: '96.2%', color: '#334155', bg: '#f1f5f9', icon: <IconCheck size={18} />, sub: 'High submission rate' },
            { label: 'Top Performers (GPA 4.0)', value: '18 Students', color: '#334155', bg: '#f1f5f9', icon: <IconStudent size={18} />, sub: 'Dean’s Honor Roll' },
            { label: 'At-Risk Indicators', value: '2 Students', color: '#334155', bg: '#f1f5f9', icon: <IconLecturer size={18} />, sub: 'Attendance < 75%' },
          ].map(s => (
            <div key={s.label} className="ent-stat-card">
              <div className="ent-stat-accent" style={{ background: s.color }} />
              <div>
                <div className="ent-stat-label">{s.label}</div>
                <div className="ent-stat-value" style={{ marginTop: 6, fontSize: '1.4rem' }}>{s.value}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>{s.sub}</div>
              </div>
            </div>
          ))}
        </div>

        {/* At-Risk & Top Performers Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 24 }}>
          {/* At-Risk Students */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 22 }}>
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', color: '#334155', marginBottom: 14 }}>
              ️ At-Risk Students (Action Required)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                { name: 'Daniel Kim', id: 'ST-2026-8843', class: 'SE-3A', attendance: '72.0%', grade: 'B-', risk: 'Low Attendance & Submission Delay' },
                { name: 'Marcus Vance', id: 'ST-2026-8849', class: 'SE-3B', attendance: '68.5%', grade: 'C+', risk: 'Missing Practical Lab 04' },
              ].map(s => (
                <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', background: 'rgba(239,68,68,0.06)', borderRadius: 10, borderLeft: '3px solid #dc2626' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{s.name} ({s.id})</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Class: {s.class} · Risk: {s.risk}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ color: '#334155', fontWeight: 800, fontSize: '0.85rem' }}>{s.attendance} Att.</div>
                    <button style={{ padding: '3px 8px', background: '#dc2626', color: '#334155', border: 'none', borderRadius: 4, fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer', marginTop: 4 }}>
                      Contact Student
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top Performers */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 22 }}>
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', color: '#334155', marginBottom: 14 }}>
               Top Performing Students (SE301 Cohort)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                { name: 'Alex Rivera', id: 'ST-2026-8841', class: 'SE-3A', score: '94.2%', grade: 'A' },
                { name: 'Sophia Martinez', id: 'ST-2026-8842', class: 'SE-3A', score: '91.8%', grade: 'A' },
                { name: 'Emily Watson', id: 'ST-2026-8844', class: 'SE-3B', score: '90.5%', grade: 'A' },
              ].map(s => (
                <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', background: 'var(--bg-element)', borderRadius: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>{s.name} ({s.id})</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Class: {s.class}</div>
                  </div>
                  <span className="ent-badge ent-badge-active" style={{ fontWeight: 800 }}>
                    {s.score} ({s.grade})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </LecturerLayout>
  );
};
