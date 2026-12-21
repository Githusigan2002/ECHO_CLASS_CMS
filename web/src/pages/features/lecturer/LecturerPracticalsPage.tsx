import React, { useState } from 'react';
import { LecturerLayout } from '../../../layouts/LecturerLayout';
import { lecturerPortalDataService, type LecturerPractical } from '../../../services/lecturerPortalDataService';
import { IconBook, IconPlus } from '../../../components/common/Icons';

export const LecturerPracticalsPage: React.FC = () => {
  const [practicals, setPracticals] = useState<LecturerPractical[]>(() => lecturerPortalDataService.getPracticals());
  const [showModal, setShowModal]     = useState(false);
  const [form, setForm]               = useState(() => ({
    title: '',
    subjectCode: 'SE301',
    subjectName: 'Software Architecture & Design',
    batch: 'SE Batch 2026',
    dueDate: new Date(Date.now() + 604800000).toISOString().split('T')[0],
    totalMarks: 20,
    instructions: '',
  }));

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || !form.instructions) return;

    lecturerPortalDataService.addPractical({
      title: form.title,
      subjectCode: form.subjectCode,
      subjectName: form.subjectName,
      batch: form.batch,
      dueDate: form.dueDate,
      totalMarks: Number(form.totalMarks) || 20,
      instructions: form.instructions,
    });

    setPracticals(lecturerPortalDataService.getPracticals());
    setShowModal(false);
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '9px 12px', border: '1px solid var(--border)',
    borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)',
    fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit',
  };

  return (
    <LecturerLayout title="Practical Exercise Management">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Lecturer Console</span><span className="ent-breadcrumb-sep">›</span>
              <span>Practical Exercises</span>
            </div>
            <div className="ent-page-title">Practical Lab Tasks & Submissions</div>
            <div className="ent-page-subtitle">Publish practical lab exercises, review script submissions, and log practical grades</div>
          </div>
          <button className="ent-primary-btn" onClick={() => setShowModal(true)} style={{ background: '#2563eb' }}>
            <IconPlus size={14} /> Create Practical Task
          </button>
        </div>

        <div className="ent-table-wrapper">
          <table className="ent-table">
            <thead>
              <tr>
                <th>Practical Title</th>
                <th>Subject</th>
                <th>Batch</th>
                <th>Due Date</th>
                <th>Total Marks</th>
                <th>Submissions</th>
                <th>Graded Count</th>
              </tr>
            </thead>
            <tbody>
              {practicals.map(p => (
                <tr key={p.id}>
                  <td>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{p.title}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>{p.instructions}</div>
                  </td>
                  <td><span className="ent-badge ent-badge-info">{p.subjectCode}</span></td>
                  <td style={{ fontSize: '0.83rem', fontWeight: 600 }}>{p.batch}</td>
                  <td style={{ fontSize: '0.83rem', fontWeight: 700, color: '#334155' }}>{p.dueDate}</td>
                  <td style={{ fontWeight: 800 }}>{p.totalMarks} Marks</td>
                  <td style={{ fontWeight: 700, color: '#334155' }}>{p.totalSubmissions} Submitted</td>
                  <td style={{ fontWeight: 700, color: '#334155' }}>{p.gradedCount} Graded</td>
                </tr>
              ))}
              {practicals.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="ent-empty">
                      <div className="ent-empty-icon"><IconBook size={28} /></div>
                      <div className="ent-empty-title">No practical exercises created</div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 480, maxWidth: '90vw', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem' }}>Create Practical Task</div>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>
            <form onSubmit={handleCreate}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Exercise Title</label>
                  <input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder="e.g. Lab 04: Component Diagram Modeling" required style={inputStyle} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Subject</label>
                  <select value={form.subjectCode} onChange={e => setForm(p => ({ ...p, subjectCode: e.target.value }))} style={inputStyle}>
                    <option value="SE301">SE301 - Software Architecture</option>
                    <option value="SE305">SE305 - Full-Stack Web Engineering</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Instructions</label>
                  <textarea rows={3} value={form.instructions} onChange={e => setForm(p => ({ ...p, instructions: e.target.value }))} placeholder="Lab requirements..." required style={{ ...inputStyle, resize: 'vertical' }} />
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                  <button type="button" className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="ent-primary-btn" style={{ flex: 2, background: '#2563eb' }}>Create Practical</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </LecturerLayout>
  );
};
