import React, { useState, useMemo } from 'react';
import { StudentLayout } from '../../../layouts/StudentLayout';
import { studentPortalDataService } from '../../../services/studentPortalDataService';
import { IconCheck, IconSearch } from '../../../components/common/Icons';

export const StudentAttendancePage: React.FC = () => {
  const [attendance] = useState(() => studentPortalDataService.getAttendance());
  const profile      = useMemo(() => studentPortalDataService.getProfile(), []);
  const [search, setSearch]             = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const filtered = useMemo(() => {
    return attendance.filter(a => {
      const matchSearch =
        a.subjectCode.toLowerCase().includes(search.toLowerCase()) ||
        a.subjectName.toLowerCase().includes(search.toLowerCase()) ||
        a.lecturerName.toLowerCase().includes(search.toLowerCase());
      const matchStatus = statusFilter === 'All' || a.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [attendance, search, statusFilter]);

  const presentCount  = attendance.filter(a => a.status === 'Present').length;
  const lateCount     = attendance.filter(a => a.status === 'Late').length;
  const excusedCount  = attendance.filter(a => a.status === 'Excused').length;
  const absentCount   = attendance.filter(a => a.status === 'Absent').length;

  return (
    <StudentLayout title="My Attendance Records">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Student Portal</span><span className="ent-breadcrumb-sep">›</span>
              <span>Attendance</span>
            </div>
            <div className="ent-page-title">Attendance Tracking & Analytics</div>
            <div className="ent-page-subtitle">Overall attendance percentage, subject breakdown, and monthly attendance log</div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 24 }}>
          {[
            { label: 'Overall Attendance', value: `${profile.attendancePercentage}%`, color: '#334155', bg: '#f1f5f9', sub: 'SLA Required: > 80%' },
            { label: 'Sessions Attended',  value: `${presentCount} Sessions`, color: '#334155', bg: '#f1f5f9', sub: 'On-time arrival' },
            { label: 'Late / Excused',      value: `${lateCount + excusedCount} Sessions`, color: '#334155', bg: '#f1f5f9', sub: 'Noted by faculty' },
            { label: 'Unexcused Absences', value: `${absentCount} Sessions`, color: '#334155', bg: '#f1f5f9', sub: 'Zero warnings' },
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

        {/* Table Wrapper */}
        <div className="ent-table-wrapper">
          <div className="ent-toolbar">
            <div className="ent-toolbar-left">
              <div className="ent-search">
                <IconSearch size={15} />
                <input placeholder="Search subject, lecturer, date..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="ent-filter-btn">
                <option value="All">All Attendance Statuses</option>
                <option value="Present">Present</option>
                <option value="Late">Late</option>
                <option value="Excused">Excused</option>
                <option value="Absent">Absent</option>
              </select>
            </div>
            <div className="ent-toolbar-right">
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{filtered.length} log entries</span>
            </div>
          </div>

          <table className="ent-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Subject</th>
                <th>Lecturer</th>
                <th>Status</th>
                <th>Remarks</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(a => (
                <tr key={a.id}>
                  <td style={{ fontFamily: 'monospace', fontSize: '0.83rem', fontWeight: 600 }}>{a.date}</td>
                  <td>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{a.subjectName}</div>
                    <div className="ent-cell-sub"><span className="ent-badge ent-badge-secondary">{a.subjectCode}</span></div>
                  </td>
                  <td style={{ fontSize: '0.83rem', fontWeight: 600 }}>{a.lecturerName}</td>
                  <td>
                    <span className={`ent-badge ${a.status === 'Present' ? 'ent-badge-active' : a.status === 'Late' || a.status === 'Excused' ? 'ent-badge-inactive' : 'ent-badge-danger'}`}>
                      {a.status}
                    </span>
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{a.remarks || '—'}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5}>
                    <div className="ent-empty">
                      <div className="ent-empty-icon"><IconCheck size={28} /></div>
                      <div className="ent-empty-title">No attendance records found</div>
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
