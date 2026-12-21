import React, { useState, useMemo } from 'react';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { adminDataService, type AttendanceRecord } from '../../../services/adminDataService';

export const AttendanceReportsPage: React.FC = () => {
  const [records] = useState<AttendanceRecord[]>(() => adminDataService.getAttendance());
  const [search, setSearch] = useState('');
  const [filterDate, setFilterDate] = useState('');

  const filtered = useMemo(() => records.filter(r => {
    const ms = r.subjectTitle.toLowerCase().includes(search.toLowerCase()) || r.classCode.toLowerCase().includes(search.toLowerCase());
    const md = !filterDate || r.date === filterDate;
    return ms && md;
  }), [records, search, filterDate]);

  const avgAttendance = records.length
    ? Math.round(records.reduce((a, r) => a + (r.presentCount / r.totalStudents) * 100, 0) / records.length)
    : 0;

  return (
    <AdminLayout title="Attendance">
      <div className="ent-page">
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Operations</span><span className="ent-breadcrumb-sep">›</span><span>Attendance</span>
            </div>
            <div className="ent-page-title">Attendance Management</div>
            <div className="ent-page-subtitle">Track and analyze student attendance across all classes</div>
          </div>
          <button className="ent-secondary-btn">Export CSV</button>
        </div>

        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {[
            { label: 'Total Sessions',   value: records.length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Avg Attendance',   value: `${avgAttendance}%`, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Total Present',    value: records.reduce((a, r) => a + r.presentCount, 0), color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Total Absent',     value: records.reduce((a, r) => a + r.absentCount, 0), color: '#334155', bg: '#f1f5f9', icon: '' },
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
                
                <input placeholder="Search by class or subject..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <input type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)}
                className="ent-filter-btn"
                style={{ cursor: 'pointer', fontFamily: 'inherit' }} />
              {filterDate && <button className="ent-filter-btn" onClick={() => setFilterDate('')}> Clear</button>}
            </div>
            <div className="ent-toolbar-right">
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{filtered.length} records</span>
            </div>
          </div>
          <table className="ent-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Class Code</th>
                <th>Subject</th>
                <th>Batch</th>
                <th>Total</th>
                <th>Present</th>
                <th>Absent</th>
                <th>Late</th>
                <th>Rate</th>
                <th>Marked By</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(r => {
                const rate = Math.round((r.presentCount / r.totalStudents) * 100);
                return (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 600, fontSize: '0.83rem' }}>{r.date}</td>
                    <td><span style={{ fontFamily: 'monospace', fontSize: '0.78rem', color: '#334155', fontWeight: 600 }}>{r.classCode}</span></td>
                    <td style={{ fontSize: '0.83rem' }}>{r.subjectTitle}</td>
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{r.batchName}</td>
                    <td style={{ fontWeight: 600 }}>{r.totalStudents}</td>
                    <td style={{ fontWeight: 700, color: '#334155' }}>{r.presentCount}</td>
                    <td style={{ fontWeight: 700, color: '#334155' }}>{r.absentCount}</td>
                    <td style={{ fontWeight: 700, color: '#334155' }}>{r.lateCount}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 60, height: 6, background: 'var(--bg-element)', borderRadius: 3 }}>
                          <div style={{ width: `${rate}%`, height: '100%', background: rate >= 90 ? '#10b981' : rate >= 75 ? '#f59e0b' : '#ef4444', borderRadius: 3 }} />
                        </div>
                        <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>{rate}%</span>
                      </div>
                    </td>
                    <td style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{r.markedBy}</td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={10}>
                  <div className="ent-empty"><div className="ent-empty-title">No attendance records found</div></div>
                </td></tr>
              )}
            </tbody>
          </table>
          <div className="ent-pagination">
            <span>Showing {filtered.length} of {records.length} records</span>
            <div className="ent-pagination-controls"><button className="ent-page-btn active">1</button></div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};
