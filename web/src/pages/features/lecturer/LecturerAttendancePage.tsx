import React, { useState } from 'react';
import { LecturerLayout } from '../../../layouts/LecturerLayout';
import { lecturerPortalDataService, type AttendanceSheet } from '../../../services/lecturerPortalDataService';
import { IconCheck, IconSearch } from '../../../components/common/Icons';

export const LecturerAttendancePage: React.FC = () => {
  const [subjectCode, setSubjectCode] = useState('SE301');
  const [className, setClassName]     = useState('SE-3A');
  const [date, setDate]               = useState(new Date().toISOString().split('T')[0]);
  const [search, setSearch]           = useState('');

  const [sheet, setSheet] = useState<AttendanceSheet>(() =>
    lecturerPortalDataService.getAttendanceSheet('SE301', 'SE-3A', new Date().toISOString().split('T')[0])
  );
  const [saveSuccess, setSaveSuccess] = useState(false);

  const loadSheet = (subj: string, cls: string, dt: string) => {
    setSubjectCode(subj);
    setClassName(cls);
    setDate(dt);
    setSheet(lecturerPortalDataService.getAttendanceSheet(subj, cls, dt));
  };

  const handleStatusChange = (studentId: string, status: 'Present' | 'Absent' | 'Late' | 'Excused') => {
    setSheet(prev => ({
      ...prev,
      students: prev.students.map(s => s.studentId === studentId ? { ...s, status } : s),
    }));
  };

  const handleRemarksChange = (studentId: string, remarks: string) => {
    setSheet(prev => ({
      ...prev,
      students: prev.students.map(s => s.studentId === studentId ? { ...s, remarks } : s),
    }));
  };

  const bulkMarkAllPresent = () => {
    setSheet(prev => ({
      ...prev,
      students: prev.students.map(s => ({ ...s, status: 'Present' })),
    }));
  };

  const handleSaveDraft = () => {
    const updated = { ...sheet, status: 'Draft' as const };
    lecturerPortalDataService.saveAttendanceSheet(updated);
    setSheet(updated);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  const handleSubmitAttendance = () => {
    const updated = { ...sheet, status: 'Submitted' as const };
    lecturerPortalDataService.saveAttendanceSheet(updated);
    setSheet(updated);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  const filteredStudents = sheet.students.filter(s =>
    s.studentName.toLowerCase().includes(search.toLowerCase()) ||
    s.studentId.toLowerCase().includes(search.toLowerCase())
  );

  const presentCount = sheet.students.filter(s => s.status === 'Present').length;
  const attendanceRate = Math.round((presentCount / sheet.students.length) * 100);

  const inputStyle: React.CSSProperties = {
    padding: '8px 12px', border: '1px solid var(--border)',
    borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)',
    fontSize: '0.83rem', outline: 'none', fontFamily: 'inherit',
  };

  return (
    <LecturerLayout title="Attendance Management">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Lecturer Console</span><span className="ent-breadcrumb-sep">›</span>
              <span>Attendance</span>
            </div>
            <div className="ent-page-title">Attendance Logging & Register</div>
            <div className="ent-page-subtitle">Mark daily class attendance, log student presence, edit remarks, and submit registers</div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="ent-secondary-btn" onClick={bulkMarkAllPresent}>
              Bulk Mark All Present
            </button>
            <button className="ent-secondary-btn" onClick={handleSaveDraft}>
              Save Draft
            </button>
            <button className="ent-primary-btn" onClick={handleSubmitAttendance} style={{ background: '#16a34a' }}>
              <IconCheck size={14} /> Submit Register
            </button>
          </div>
        </div>

        {saveSuccess && (
          <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid #16a34a', color: '#334155', padding: '10px 16px', borderRadius: 8, marginBottom: 20, fontSize: '0.875rem', fontWeight: 600 }}>
            Attendance sheet saved successfully! (Status: {sheet.status})
          </div>
        )}

        {/* Filters & Selector Bar */}
        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 18, marginBottom: 20, display: 'flex', gap: 16, alignItems: 'center' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>Subject</label>
            <select value={subjectCode} onChange={e => loadSheet(e.target.value, className, date)} style={inputStyle}>
              <option value="SE301">SE301 - Software Architecture</option>
              <option value="SE305">SE305 - Full-Stack Engineering</option>
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>Class Section</label>
            <select value={className} onChange={e => loadSheet(subjectCode, e.target.value, date)} style={inputStyle}>
              <option value="SE-3A">SE-3A (Batch 2026)</option>
              <option value="SE-3B">SE-3B (Batch 2026)</option>
              <option value="SE-4A">SE-4A (Batch 2025)</option>
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>Session Date</label>
            <input type="date" value={date} onChange={e => loadSheet(subjectCode, className, e.target.value)} style={inputStyle} />
          </div>

          <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Session Attendance Rate</div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#334155' }}>{attendanceRate}% ({presentCount}/{sheet.students.length})</div>
          </div>
        </div>

        {/* Student Register Table */}
        <div className="ent-table-wrapper">
          <div className="ent-toolbar">
            <div className="ent-toolbar-left">
              <div className="ent-search">
                <IconSearch size={15} />
                <input placeholder="Search student name or ID..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
            </div>
            <div className="ent-toolbar-right">
              <span className={`ent-badge ${sheet.status === 'Submitted' ? 'ent-badge-active' : 'ent-badge-inactive'}`}>
                Status: {sheet.status}
              </span>
            </div>
          </div>

          <table className="ent-table">
            <thead>
              <tr>
                <th>Student ID</th>
                <th>Student Name</th>
                <th>Attendance Status</th>
                <th>Remarks</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.map(s => (
                <tr key={s.studentId}>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{s.studentId}</td>
                  <td style={{ fontWeight: 600 }}>{s.studentName}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {(['Present', 'Absent', 'Late', 'Excused'] as const).map(st => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleStatusChange(s.studentId, st)}
                          style={{
                            padding: '4px 10px', borderRadius: 6, fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer',
                            border: s.status === st ? 'none' : '1px solid var(--border)',
                            background: s.status === st
                              ? (st === 'Present' ? '#16a34a' : st === 'Absent' ? '#dc2626' : '#d97706')
                              : 'transparent',
                            color: s.status === st ? '#fff' : 'var(--text-secondary)',
                          }}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </td>
                  <td>
                    <input
                      type="text"
                      value={s.remarks || ''}
                      onChange={e => handleRemarksChange(s.studentId, e.target.value)}
                      placeholder="Add optional remark..."
                      style={{ ...inputStyle, width: 220 }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </LecturerLayout>
  );
};
