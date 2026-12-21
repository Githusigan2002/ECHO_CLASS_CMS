import React, { useState, useMemo } from 'react';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { adminDataService, type TimetableSlot } from '../../../services/adminDataService';

const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday'] as const;
const dayColors = ['#1E3A5F','#374151','#1E3A5F','#374151','#1E3A5F'];

export const TimetableManagementPage: React.FC = () => {
  const [slots, setSlots] = useState<TimetableSlot[]>(() => adminDataService.getTimetable());
  const [activeDay, setActiveDay] = useState<typeof DAYS[number]>('Monday');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing]     = useState<TimetableSlot | null>(null);
  const [form, setForm]           = useState<Partial<TimetableSlot>>({});
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const daySlots = useMemo(() => slots.filter(s => s.day === activeDay), [slots, activeDay]);

  const openAdd  = () => { setEditing(null); setForm({ day: activeDay, timeSlot: '09:00 - 11:00' }); setShowModal(true); };
  const openEdit = (s: TimetableSlot) => { setEditing(s); setForm({ ...s }); setShowModal(true); };

  const save = () => {
    if (!form.subjectTitle || !form.timeSlot) return;
    let updated: TimetableSlot[];
    if (editing) {
      updated = slots.map(s => s.id === editing.id ? { ...editing, ...form } as TimetableSlot : s);
    } else {
      updated = [...slots, { id: `t${Date.now()}`, day: form.day as TimetableSlot['day'] || activeDay, timeSlot: form.timeSlot!, subjectCode: form.subjectCode || '', subjectTitle: form.subjectTitle!, room: form.room || '', lecturer: form.lecturer || '', classCode: form.classCode || '', batchName: form.batchName || '' }];
    }
    setSlots(updated);
    adminDataService.saveTimetable(updated);
    setShowModal(false);
  };

  const deleteItem = (id: string) => {
    const u = slots.filter(s => s.id !== id);
    setSlots(u);
    adminDataService.saveTimetable(u);
    setConfirmDelete(null);
  };

  const inputStyle: React.CSSProperties = { width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' };

  return (
    <AdminLayout title="Timetable">
      <div className="ent-page">
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Operations</span><span className="ent-breadcrumb-sep">›</span><span>Timetable</span>
            </div>
            <div className="ent-page-title">Timetable Management</div>
            <div className="ent-page-subtitle">Manage weekly class schedules, room and lecturer allocation</div>
          </div>
          <button className="ent-primary-btn" onClick={openAdd}>+ Add Slot</button>
        </div>

        {/* Summary stats */}
        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(5, 1fr)', marginBottom: 20 }}>
          {DAYS.map((day, i) => (
            <div
              key={day}
              className="ent-stat-card"
              style={{ cursor: 'pointer', borderColor: activeDay === day ? dayColors[i] : 'var(--border)' }}
              onClick={() => setActiveDay(day)}
            >
              <div className="ent-stat-accent" style={{ background: dayColors[i] }} />
              <div className="ent-stat-label">{day}</div>
              <div className="ent-stat-value" style={{ marginTop: 6 }}>{slots.filter(s => s.day === day).length}</div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>sessions</div>
            </div>
          ))}
        </div>

        {/* Day view */}
        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>
              {activeDay} — {daySlots.length} session{daySlots.length !== 1 ? 's' : ''}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {DAYS.map((day, i) => (
                <button key={day} onClick={() => setActiveDay(day)}
                  style={{
                    padding: '5px 12px', borderRadius: 6,
                    border: `1px solid ${activeDay === day ? dayColors[i] : 'var(--border)'}`,
                    background: activeDay === day ? `${dayColors[i]}15` : 'transparent',
                    color: activeDay === day ? dayColors[i] : 'var(--text-muted)',
                    fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                    transition: 'all 0.15s ease',
                  }}>
                  {day.slice(0, 3)}
                </button>
              ))}
            </div>
          </div>

          {daySlots.length === 0 ? (
            <div className="ent-empty">
              
              <div className="ent-empty-title">No sessions on {activeDay}</div>
              <div className="ent-empty-text">Click "+ Add Slot" to schedule a class for this day.</div>
            </div>
          ) : (
            <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {daySlots.sort((a, b) => a.timeSlot.localeCompare(b.timeSlot)).map(slot => {
                const dayIdx = DAYS.indexOf(activeDay);
                const color  = dayColors[dayIdx >= 0 ? dayIdx : 0];
                return (
                  <div key={slot.id} style={{
                    display: 'flex', gap: 14, padding: '14px 16px',
                    background: 'var(--bg-element)', borderRadius: 10,
                    borderLeft: `4px solid ${color}`,
                    transition: 'all 0.15s ease',
                  }}>
                    <div style={{ minWidth: 110, borderRight: '1px solid var(--border)', paddingRight: 14 }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, color, marginBottom: 2 }}>{slot.timeSlot}</div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{slot.classCode}</div>
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)', marginBottom: 2 }}>{slot.subjectTitle}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        <span>{slot.lecturer}</span>
                        <span style={{ margin: '0 8px' }}>·</span>
                        <span>{slot.room}</span>
                        <span style={{ margin: '0 8px' }}>·</span>
                        <span>{slot.batchName}</span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                      <button className="ent-action-btn edit" onClick={() => openEdit(slot)}>Edit</button>
                      <button className="ent-action-btn danger" onClick={() => setConfirmDelete(slot.id)}>Delete</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 520, maxWidth: '90vw', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>{editing ? 'Edit Time Slot' : 'Add Time Slot'}</div>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Day</label>
                <select value={form.day || activeDay} onChange={e => setForm(p => ({ ...p, day: e.target.value as TimetableSlot['day'] }))} style={inputStyle}>
                  {DAYS.map(d => <option key={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Time Slot</label>
                <input value={form.timeSlot || ''} onChange={e => setForm(p => ({ ...p, timeSlot: e.target.value }))} placeholder="09:00 - 11:00" style={inputStyle} />
              </div>
              {[
                { key: 'subjectCode', label: 'Subject Code' },
                { key: 'subjectTitle', label: 'Subject Title' },
                { key: 'lecturer', label: 'Lecturer' },
                { key: 'room', label: 'Room' },
                { key: 'classCode', label: 'Class Code' },
                { key: 'batchName', label: 'Batch' },
              ].map(({ key, label }) => (
                <div key={key}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{label}</label>
                  <input value={(form as Record<string, unknown>)[key] as string || ''} onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))} style={inputStyle} />
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setShowModal(false)}>Cancel</button>
              <button className="ent-primary-btn" style={{ flex: 2 }} onClick={save}>{editing ? 'Save Changes' : 'Add Slot'}</button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 24, width: 360, textAlign: 'center', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, marginBottom: 16 }}>Remove this timetable slot?</div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setConfirmDelete(null)}>Cancel</button>
              <button onClick={() => deleteItem(confirmDelete)} style={{ flex: 1, padding: '8px', background: '#ef4444', color: '#334155', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontFamily: 'inherit' }}>Remove</button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
