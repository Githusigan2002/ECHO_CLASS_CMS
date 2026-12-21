import React, { useState, useMemo } from 'react';
import { StudentLayout } from '../../../layouts/StudentLayout';
import { studentPortalDataService } from '../../../services/studentPortalDataService';
import { IconGrade } from '../../../components/common/Icons';

export const StudentGradesPage: React.FC = () => {
  const [grades] = useState(() => studentPortalDataService.getGrades());
  const profile  = useMemo(() => studentPortalDataService.getProfile(), []);

  return (
    <StudentLayout title="My Grades & Transcript">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Student Portal</span><span className="ent-breadcrumb-sep">›</span>
              <span>Grades</span>
            </div>
            <div className="ent-page-title">Academic Grades & GPA Transcript</div>
            <div className="ent-page-subtitle">Official semester grade point average (GPA), credits earned, assignment, and exam scores</div>
          </div>
        </div>

        {/* GPA Stats */}
        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 24 }}>
          {[
            { label: 'Current Semester GPA', value: `${profile.gpa} / 4.0`, color: '#334155', bg: '#f1f5f9', sub: 'First Class Honors Rank' },
            { label: 'Cumulative CGPA',     value: `${profile.cgpa} / 4.0`, color: '#334155', bg: '#f1f5f9', sub: '7 Semesters Total' },
            { label: 'Enrolled Subjects',   value: `${grades.length} Subjects`, color: '#334155', bg: '#f1f5f9', sub: '18 Credits Completed' },
            { label: 'Academic Distinction',value: 'Dean’s List', color: '#334155', bg: '#f1f5f9', sub: 'Top 5% Cohort' },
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

        {/* Grade Transcript Table */}
        <div className="ent-table-wrapper">
          <div className="ent-toolbar">
            <div className="ent-toolbar-left">
              <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>Semester 1 Grade Transcript</span>
            </div>
            <div className="ent-toolbar-right">
              <span className="ent-badge ent-badge-active">Read-Only Official Record</span>
            </div>
          </div>

          <table className="ent-table">
            <thead>
              <tr>
                <th>Subject Code & Name</th>
                <th>Credits</th>
                <th>Assignment Score</th>
                <th>Practical Score</th>
                <th>Exam Score</th>
                <th>Final Grade</th>
                <th>GPA Points</th>
              </tr>
            </thead>
            <tbody>
              {grades.map(g => (
                <tr key={g.subjectCode}>
                  <td>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{g.subjectName}</div>
                    <div className="ent-cell-sub"><span className="ent-badge ent-badge-secondary">{g.subjectCode}</span></div>
                  </td>
                  <td style={{ fontWeight: 700 }}>{g.credits} Credits</td>
                  <td style={{ fontSize: '0.85rem' }}>{g.assignmentScore}%</td>
                  <td style={{ fontSize: '0.85rem' }}>{g.practicalScore}%</td>
                  <td style={{ fontSize: '0.85rem', fontWeight: 600 }}>{g.examScore}%</td>
                  <td>
                    <span className="ent-badge ent-badge-active" style={{ fontSize: '0.83rem', fontWeight: 800 }}>
                      {g.finalGrade}
                    </span>
                  </td>
                  <td style={{ fontWeight: 800, color: '#334155' }}>{g.gpaPoint.toFixed(1)}</td>
                </tr>
              ))}
              {grades.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="ent-empty">
                      <div className="ent-empty-icon"><IconGrade size={28} /></div>
                      <div className="ent-empty-title">No grade transcript recorded for this semester</div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </StudentLayout>
  );
};
