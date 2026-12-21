import React, { useState, useMemo } from 'react';
import { LecturerLayout } from '../../../layouts/LecturerLayout';
import { lecturerPortalDataService } from '../../../services/lecturerPortalDataService';
import { IconCalendar, IconSearch } from '../../../components/common/Icons';

export const LecturerTimetablePage: React.FC = () => {
  const [timetable] = useState(() => lecturerPortalDataService.getTimetable());
  const [viewMode, setViewMode]   = useState<'weekly' | 'daily'>('weekly');
  const [selectedDay, setSelectedDay] = useState<'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday'>('Monday');
  const [search, setSearch]       = useState('');

  const days: ('Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday')[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

  const filtered = useMemo(() => {
    return timetable.filter(t => {
      const matchSearch =
        t.subjectCode.toLowerCase().includes(search.toLowerCase()) ||
        t.subjectName.toLowerCase().includes(search.toLowerCase()) ||
        t.className.toLowerCase().includes(search.toLowerCase()) ||
        t.room.toLowerCase().includes(search.toLowerCase());
      const matchDay = viewMode === 'weekly' || t.day === selectedDay;
      return matchSearch && matchDay;
    });
  }, [timetable, search, viewMode, selectedDay]);

  return (
    <LecturerLayout title="Faculty Teaching Timetable">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Lecturer Console</span><span className="ent-breadcrumb-sep">›</span>
              <span>My Timetable</span>
            </div>
            <div className="ent-page-title">Faculty Weekly Teaching Matrix</div>
            <div className="ent-page-subtitle">View assigned lecture sessions, lab blocks, room locations, and class sections</div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              onClick={() => setViewMode('weekly')}
              className={`ent-secondary-btn ${viewMode === 'weekly' ? 'active' : ''}`}
              style={{ background: viewMode === 'weekly' ? '#2563eb' : 'var(--bg-element)', color: viewMode === 'weekly' ? '#fff' : 'var(--text-primary)' }}
            >
              Weekly View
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

        <div className="ent-table-wrapper">
          <div className="ent-toolbar">
            <div className="ent-toolbar-left">
              <div className="ent-search">
                <IconSearch size={15} />
                <input placeholder="Search subject code, class, room..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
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
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{filtered.length} teaching sessions</span>
            </div>
          </div>

          <table className="ent-table">
            <thead>
              <tr>
                <th>Day & Time</th>
                <th>Subject</th>
                <th>Class Section</th>
                <th>Batch</th>
                <th>Location & Hall</th>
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
                  <td><span className="ent-badge ent-badge-info" style={{ fontWeight: 700 }}>{t.className}</span></td>
                  <td style={{ fontSize: '0.83rem', fontWeight: 600 }}>{t.batch}</td>
                  <td>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700 }}>{t.room}</div>
                    <div className="ent-cell-sub">{t.building}</div>
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{t.semester}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className="ent-empty">
                      <div className="ent-empty-icon"><IconCalendar size={28} /></div>
                      <div className="ent-empty-title">No teaching sessions scheduled for selected filter</div>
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
