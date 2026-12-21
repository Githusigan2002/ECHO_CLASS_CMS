import React, { useState, useMemo } from 'react';
import { StudentLayout } from '../../../layouts/StudentLayout';
import { studentPortalDataService } from '../../../services/studentPortalDataService';
import { IconCalendar, IconSearch } from '../../../components/common/Icons';

export const StudentTimetablePage: React.FC = () => {
  const [timetable] = useState(() => studentPortalDataService.getTimetable());
  const [viewMode, setViewMode]   = useState<'weekly' | 'daily'>('weekly');
  const [selectedDay, setSelectedDay] = useState<'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday'>('Monday');
  const [search, setSearch]       = useState('');
  const [semesterFilter, setSemesterFilter] = useState('Semester 1');

  const days: ('Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday')[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

  const filtered = useMemo(() => {
    return timetable.filter(t => {
      const matchSearch =
        t.subjectCode.toLowerCase().includes(search.toLowerCase()) ||
        t.subjectName.toLowerCase().includes(search.toLowerCase()) ||
        t.lecturerName.toLowerCase().includes(search.toLowerCase()) ||
        t.classroom.toLowerCase().includes(search.toLowerCase());
      const matchSem = semesterFilter === 'All' || t.semester === semesterFilter;
      const matchDay = viewMode === 'weekly' || t.day === selectedDay;
      return matchSearch && matchSem && matchDay;
    });
  }, [timetable, search, semesterFilter, viewMode, selectedDay]);

  return (
    <StudentLayout title="My Academic Timetable">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Student Portal</span><span className="ent-breadcrumb-sep">›</span>
              <span>My Timetable</span>
            </div>
            <div className="ent-page-title">Weekly Class Session Matrix</div>
            <div className="ent-page-subtitle">View assigned lectures, labs, tutorial halls, and faculty session times</div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              onClick={() => setViewMode('weekly')}
              className={`ent-secondary-btn ${viewMode === 'weekly' ? 'active' : ''}`}
              style={{ background: viewMode === 'weekly' ? '#2563eb' : 'var(--bg-element)', color: viewMode === 'weekly' ? '#fff' : 'var(--text-primary)' }}
            >
              Weekly Grid
            </button>
            <button
              onClick={() => setViewMode('daily')}
              className={`ent-secondary-btn ${viewMode === 'daily' ? 'active' : ''}`}
              style={{ background: viewMode === 'daily' ? '#2563eb' : 'var(--bg-element)', color: viewMode === 'daily' ? '#fff' : 'var(--text-primary)' }}
            >
              Daily View
            </button>
          </div>
        </div>

        {/* Toolbar & Filters */}
        <div className="ent-table-wrapper" style={{ marginBottom: 24 }}>
          <div className="ent-toolbar">
            <div className="ent-toolbar-left">
              <div className="ent-search">
                <IconSearch size={15} />
                <input placeholder="Search subject name, code, lecturer, room..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <select value={semesterFilter} onChange={e => setSemesterFilter(e.target.value)} className="ent-filter-btn">
                <option value="All">All Semesters</option>
                <option value="Semester 1">Semester 1</option>
                <option value="Semester 2">Semester 2</option>
              </select>
              {viewMode === 'daily' && (
                <div style={{ display: 'flex', gap: 6 }}>
                  {days.map(d => (
                    <button
                      key={d}
                      onClick={() => setSelectedDay(d)}
                      style={{
                        padding: '6px 12px', borderRadius: 6, fontSize: '0.78rem', fontWeight: 600, border: 'none', cursor: 'pointer',
                        background: selectedDay === d ? '#2563eb' : 'var(--bg-element)',
                        color: selectedDay === d ? '#fff' : 'var(--text-secondary)',
                      }}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="ent-toolbar-right">
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{filtered.length} scheduled class sessions</span>
            </div>
          </div>

          <table className="ent-table">
            <thead>
              <tr>
                <th>Day & Time</th>
                <th>Subject</th>
                <th>Lecturer</th>
                <th>Location & Hall</th>
                <th>Session Type</th>
                <th>Semester</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(t => (
                <tr key={t.id}>
                  <td>
                    <div style={{ fontWeight: 800, color: '#334155', fontSize: '0.85rem' }}>{t.day}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t.startTime} - {t.endTime}</div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{t.subjectName}</div>
                    <div className="ent-cell-sub"><span className="ent-badge ent-badge-secondary">{t.subjectCode}</span></div>
                  </td>
                  <td style={{ fontSize: '0.83rem', fontWeight: 600 }}>{t.lecturerName}</td>
                  <td>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700 }}>{t.classroom}</div>
                    <div className="ent-cell-sub">{t.building}</div>
                  </td>
                  <td>
                    <span className={`ent-badge ${t.classType === 'Lecture' ? 'ent-badge-info' : t.classType === 'Lab' ? 'ent-badge-active' : 'ent-badge-secondary'}`}>
                      {t.classType}
                    </span>
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{t.semester}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className="ent-empty">
                      <div className="ent-empty-icon"><IconCalendar size={28} /></div>
                      <div className="ent-empty-title">No class sessions scheduled for selected filter</div>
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
