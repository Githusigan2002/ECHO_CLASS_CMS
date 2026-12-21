import React, { useState, useMemo } from 'react';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { adminDataService, type Grade } from '../../../services/adminDataService';

const gradeColor: Record<string, string> = {
  'A+': '#10b981','A': '#10b981','A-': '#10b981',
  'B+': '#1E3A5F','B': '#1E3A5F','B-': '#374151',
  'C+': '#f59e0b','C': '#f59e0b',
  'D': '#ef4444','F': '#ef4444',
};

export const GradesReportsPage: React.FC = () => {
  const [grades] = useState<Grade[]>(() => adminDataService.getGrades());
  const [search, setSearch]       = useState('');
  const [filterSemester, setFS]   = useState('All');

  const filtered = useMemo(() => grades.filter(g => {
    const ms = g.studentName.toLowerCase().includes(search.toLowerCase()) ||
      g.registrationNo.toLowerCase().includes(search.toLowerCase()) ||
      g.subjectCode.includes(search);
    const mf = filterSemester === 'All' || g.semester === filterSemester;
    return ms && mf;
  }), [grades, search, filterSemester]);

  const avgGpa = grades.length ? (grades.reduce((a, g) => a + g.gpa, 0) / grades.length).toFixed(2) : '0.00';
  const topGrade = grades.filter(g => g.grade === 'A' || g.grade === 'A+').length;
  const atRisk   = grades.filter(g => g.grade === 'D' || g.grade === 'F').length;

  return (
    <AdminLayout title="Grades & Reports">
      <div className="ent-page">
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Reports</span><span className="ent-breadcrumb-sep">›</span><span>Grades</span>
            </div>
            <div className="ent-page-title">Grades & Reports</div>
            <div className="ent-page-subtitle">View and analyze student academic performance records</div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="ent-secondary-btn">Export Excel</button>
            <button className="ent-primary-btn">Generate PDF Report</button>
          </div>
        </div>

        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {[
            { label: 'Total Records',  value: grades.length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Average GPA',    value: avgGpa, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Top Grades (A)', value: topGrade, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'At-Risk (D/F)',  value: atRisk, color: '#334155', bg: '#f1f5f9', icon: '' },
          ].map(s => (
            <div key={s.label} className="ent-stat-card">
              <div className="ent-stat-accent" style={{ background: s.color }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div><div className="ent-stat-label">{s.label}</div><div className="ent-stat-value" style={{ marginTop: 6 }}>{s.value}</div></div>
                <div className="ent-stat-icon" style={{ background: s.bg, fontSize: 18 }}>{s.icon}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="ent-table-wrapper">
          <div className="ent-toolbar">
            <div className="ent-toolbar-left">
              <div className="ent-search">
                
                <input placeholder="Search by student name, ID, or subject..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <select value={filterSemester} onChange={e => setFS(e.target.value)} className="ent-filter-btn" style={{ cursor: 'pointer' }}>
                <option>All</option>
                {[...new Set(grades.map(g => g.semester))].map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="ent-toolbar-right">
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{filtered.length} records</span>
            </div>
          </div>
          <table className="ent-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Reg. No.</th>
                <th>Subject</th>
                <th>Semester</th>
                <th>Assignment</th>
                <th>Practical</th>
                <th>Midterm</th>
                <th>Final</th>
                <th>Total</th>
                <th>Grade</th>
                <th>GPA</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(g => (
                <tr key={g.id}>
                  <td>
                    <div className="ent-cell-profile">
                      <div className="ent-avatar" style={{ background: '#374151', fontSize: '0.65rem' }}>
                        {g.studentName.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase()}
                      </div>
                      <div className="ent-cell-name" style={{ fontSize: '0.83rem' }}>{g.studentName}</div>
                    </div>
                  </td>
                  <td style={{ fontFamily: 'monospace', fontSize: '0.78rem', color: 'var(--text-muted)' }}>{g.registrationNo}</td>
                  <td>
                    <div style={{ fontSize: '0.83rem', fontWeight: 600 }}>{g.subjectName}</div>
                    <div className="ent-cell-sub">{g.subjectCode}</div>
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{g.semester}</td>
                  <td style={{ textAlign: 'center', fontWeight: 600 }}>{g.assignmentScore}</td>
                  <td style={{ textAlign: 'center', fontWeight: 600 }}>{g.practicalScore}</td>
                  <td style={{ textAlign: 'center', fontWeight: 600 }}>{g.midtermScore}</td>
                  <td style={{ textAlign: 'center', fontWeight: 600 }}>{g.finalScore}</td>
                  <td style={{ textAlign: 'center', fontWeight: 700 }}>{g.totalScore}</td>
                  <td>
                    <span className="ent-badge" style={{ background: `${gradeColor[g.grade]}15`, color: gradeColor[g.grade], fontWeight: 800, fontSize: '0.8rem' }}>
                      {g.grade}
                    </span>
                  </td>
                  <td style={{ fontWeight: 700, color: g.gpa >= 3.5 ? '#15803D' : g.gpa >= 2.5 ? '#1E3A5F' : '#B91C1C', textAlign: 'center' }}>
                    {g.gpa.toFixed(1)}
                  </td>
                  <td>
                    <span className={`ent-badge ${g.status === 'Confirmed' ? 'ent-badge-active' : g.status === 'Provisional' ? 'ent-badge-info' : 'ent-badge-inactive'}`}>
                      {g.status}
                    </span>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={12}>
                  <div className="ent-empty"><div className="ent-empty-title">No grade records found</div></div>
                </td></tr>
              )}
            </tbody>
          </table>
          <div className="ent-pagination">
            <span>Showing {filtered.length} of {grades.length} records</span>
            <div className="ent-pagination-controls"><button className="ent-page-btn active">1</button></div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};
