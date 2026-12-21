import React, { useState } from 'react';
import { LecturerLayout } from '../../../layouts/LecturerLayout';
import { lecturerPortalDataService, type StudentGradeRecord } from '../../../services/lecturerPortalDataService';
import { IconCheck, IconGrade } from '../../../components/common/Icons';

export const LecturerGradesPage: React.FC = () => {
  const [grades, setGrades] = useState<StudentGradeRecord[]>(() => lecturerPortalDataService.getGrades());
  const [saveDone, setSaveDone] = useState(false);

  const handleScoreChange = (studentId: string, field: 'assignmentScore' | 'practicalScore' | 'examScore', val: number) => {
    const updated = grades.map(g => {
      if (g.studentId === studentId) {
        const asg = field === 'assignmentScore' ? val : g.assignmentScore;
        const prac = field === 'practicalScore' ? val : g.practicalScore;
        const exm = field === 'examScore' ? val : g.examScore;
        const finalScore = Math.round((asg * 0.3 + prac * 0.2 + exm * 0.5) * 10) / 10;
        let finalGrade = 'F';
        if (finalScore >= 90) finalGrade = 'A';
        else if (finalScore >= 85) finalGrade = 'A-';
        else if (finalScore >= 80) finalGrade = 'B+';
        else if (finalScore >= 75) finalGrade = 'B';
        else if (finalScore >= 70) finalGrade = 'B-';

        return { ...g, [field]: val, finalScore, finalGrade };
      }
      return g;
    });
    setGrades(updated);
  };

  const publishAll = () => {
    grades.forEach(g => lecturerPortalDataService.saveGrade(g.studentId, { ...g, status: 'Published' }));
    setGrades(lecturerPortalDataService.getGrades());
    setSaveDone(true);
    setTimeout(() => setSaveDone(false), 2500);
  };

  const inputStyle: React.CSSProperties = {
    width: 65, padding: '4px 8px', border: '1px solid var(--border)',
    borderRadius: 6, background: 'var(--bg-element)', color: 'var(--text-primary)',
    fontSize: '0.85rem', outline: 'none', textAlign: 'center', fontFamily: 'inherit', fontWeight: 700,
  };

  return (
    <LecturerLayout title="Gradebook & Marks Entry">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Lecturer Console</span><span className="ent-breadcrumb-sep">›</span>
              <span>Grades</span>
            </div>
            <div className="ent-page-title">Gradebook Matrix & Marks Entry</div>
            <div className="ent-page-subtitle">Enter assignment, practical, and final exam scores to calculate weighted semester grades</div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="ent-secondary-btn" onClick={() => alert('Exporting gradebook to CSV...')} style={{ background: 'var(--bg-element)' }}>
              Export Gradebook (CSV)
            </button>
            <button className="ent-primary-btn" onClick={publishAll} style={{ background: '#16a34a' }}>
              <IconCheck size={14} /> Publish All Grades
            </button>
          </div>
        </div>

        {saveDone && (
          <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid #16a34a', color: '#334155', padding: '10px 16px', borderRadius: 8, marginBottom: 20, fontSize: '0.875rem', fontWeight: 600 }}>
            Grades published to student portals successfully!
          </div>
        )}

        <div className="ent-table-wrapper">
          <div className="ent-toolbar">
            <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>SE301 Software Architecture Gradebook</span>
          </div>

          <table className="ent-table">
            <thead>
              <tr>
                <th>Student ID & Name</th>
                <th>Assignment (30%)</th>
                <th>Practical (20%)</th>
                <th>Final Exam (50%)</th>
                <th>Weighted Score</th>
                <th>Final Grade</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {grades.map(g => (
                <tr key={g.studentId}>
                  <td>
                    <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{g.studentName}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{g.studentId}</div>
                  </td>
                  <td>
                    <input
                      type="number"
                      value={g.assignmentScore}
                      onChange={e => handleScoreChange(g.studentId, 'assignmentScore', Number(e.target.value))}
                      style={inputStyle}
                    /> %
                  </td>
                  <td>
                    <input
                      type="number"
                      value={g.practicalScore}
                      onChange={e => handleScoreChange(g.studentId, 'practicalScore', Number(e.target.value))}
                      style={inputStyle}
                    /> %
                  </td>
                  <td>
                    <input
                      type="number"
                      value={g.examScore}
                      onChange={e => handleScoreChange(g.studentId, 'examScore', Number(e.target.value))}
                      style={inputStyle}
                    /> %
                  </td>
                  <td style={{ fontWeight: 800, fontSize: '0.95rem', color: '#334155' }}>
                    {g.finalScore}%
                  </td>
                  <td>
                    <span className="ent-badge ent-badge-active" style={{ fontWeight: 800, fontSize: '0.83rem' }}>
                      Grade {g.finalGrade}
                    </span>
                  </td>
                  <td>
                    <span className={`ent-badge ${g.status === 'Published' ? 'ent-badge-active' : 'ent-badge-inactive'}`}>
                      {g.status}
                    </span>
                  </td>
                </tr>
              ))}
              {grades.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="ent-empty">
                      <div className="ent-empty-icon"><IconGrade size={28} /></div>
                      <div className="ent-empty-title">No student grades recorded</div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </LecturerLayout>
  );
};
