import React, { useState, useMemo } from 'react';
import { LecturerLayout } from '../../../layouts/LecturerLayout';
import { lecturerPortalDataService, type LecturerAssignment, type LecturerAssignmentSubmission } from '../../../services/lecturerPortalDataService';
import { IconFileText, IconPlus, IconSearch } from '../../../components/common/Icons';

export const LecturerAssignmentsPage: React.FC = () => {
  const [assignments, setAssignments]   = useState<LecturerAssignment[]>(() => lecturerPortalDataService.getAssignments());
  const [submissions, setSubmissions]   = useState<LecturerAssignmentSubmission[]>(() => lecturerPortalDataService.getSubmissions());
  const [search, setSearch]             = useState('');
  
  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [activeSub, setActiveSub]             = useState<LecturerAssignmentSubmission | null>(null);
  const [gradeScore, setGradeScore]           = useState<number>(90);
  const [gradeFeedback, setGradeFeedback]     = useState<string>('');

  const [form, setForm] = useState<Partial<LecturerAssignment>>(() => ({
    subjectCode: 'SE301',
    subjectName: 'Software Architecture & Design',
    batch: 'SE Batch 2026',
    className: 'SE-3A',
    dueDate: new Date(Date.now() + 864000000).toISOString().split('T')[0],
    totalMarks: 100,
    status: 'Published',
  }));

  const filteredAssignments = useMemo(() => {
    return assignments.filter(a =>
      a.title.toLowerCase().includes(search.toLowerCase()) ||
      a.subjectCode.toLowerCase().includes(search.toLowerCase())
    );
  }, [assignments, search]);

  const handleCreateAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || !form.instructions) return;

    lecturerPortalDataService.addAssignment({
      title: form.title!,
      subjectCode: form.subjectCode!,
      subjectName: form.subjectName!,
      batch: form.batch!,
      className: form.className!,
      dueDate: form.dueDate!,
      totalMarks: Number(form.totalMarks) || 100,
      instructions: form.instructions!,
      status: (form.status as LecturerAssignment['status']) || 'Published',
    });

    setAssignments(lecturerPortalDataService.getAssignments());
    setShowCreateModal(false);
  };

  const handleGradeSubmission = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSub) return;

    lecturerPortalDataService.gradeSubmission(activeSub.id, Number(gradeScore), gradeFeedback);
    setSubmissions(lecturerPortalDataService.getSubmissions());
    setActiveSub(null);
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '9px 12px', border: '1px solid var(--border)',
    borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)',
    fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit',
  };

  return (
    <LecturerLayout title="Coursework & Assignment Manager">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Lecturer Console</span><span className="ent-breadcrumb-sep">›</span>
              <span>Assignments</span>
            </div>
            <div className="ent-page-title">Assignment Management & Submissions Queue</div>
            <div className="ent-page-subtitle">Publish coursework tasks, set due dates, inspect student file uploads, and issue grades</div>
          </div>
          <button className="ent-primary-btn" onClick={() => setShowCreateModal(true)} style={{ background: '#2563eb' }}>
            <IconPlus size={14} /> Create Assignment
          </button>
        </div>

        {/* Assignment List */}
        <div className="ent-table-wrapper" style={{ marginBottom: 24 }}>
          <div className="ent-toolbar">
            <div className="ent-toolbar-left">
              <div className="ent-search">
                <IconSearch size={15} />
                <input placeholder="Search assignment title..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
            </div>
          </div>

          <table className="ent-table">
            <thead>
              <tr>
                <th>Assignment Title</th>
                <th>Subject</th>
                <th>Target Class</th>
                <th>Due Date</th>
                <th>Total Marks</th>
                <th>Status</th>
                <th>Submissions</th>
              </tr>
            </thead>
            <tbody>
              {filteredAssignments.map(a => (
                <tr key={a.id}>
                  <td>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{a.title}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>{a.instructions}</div>
                  </td>
                  <td><span className="ent-badge ent-badge-info">{a.subjectCode}</span></td>
                  <td style={{ fontSize: '0.83rem', fontWeight: 600 }}>{a.className} ({a.batch})</td>
                  <td style={{ fontSize: '0.83rem', fontWeight: 700, color: '#334155' }}>{a.dueDate}</td>
                  <td style={{ fontWeight: 800 }}>{a.totalMarks} Marks</td>
                  <td>
                    <span className={`ent-badge ${a.status === 'Published' ? 'ent-badge-active' : 'ent-badge-inactive'}`}>
                      {a.status}
                    </span>
                  </td>
                  <td style={{ fontWeight: 700, color: '#334155' }}>
                    {a.totalSubmissions} Submitted
                  </td>
                </tr>
              ))}
              {filteredAssignments.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="ent-empty">
                      <div className="ent-empty-icon"><IconFileText size={28} /></div>
                      <div className="ent-empty-title">No assignments found</div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Submissions Queue Table */}
        <div className="ent-table-wrapper">
          <div className="ent-toolbar">
            <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>Student Submissions Queue</span>
          </div>

          <table className="ent-table">
            <thead>
              <tr>
                <th>Student ID & Name</th>
                <th>Submitted File</th>
                <th>Submitted Date</th>
                <th>Status</th>
                <th>Grade Score</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {submissions.map(sub => (
                <tr key={sub.id}>
                  <td>
                    <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{sub.studentName}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{sub.studentId}</div>
                  </td>
                  <td style={{ fontFamily: 'monospace', fontSize: '0.8rem', color: '#334155' }}>{sub.submittedFile}</td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{sub.submittedAt}</td>
                  <td>
                    <span className={`ent-badge ${sub.status === 'Graded' ? 'ent-badge-active' : 'ent-badge-inactive'}`}>
                      {sub.status}
                    </span>
                  </td>
                  <td style={{ fontWeight: 800 }}>
                    {sub.obtainedMarks !== undefined ? `${sub.obtainedMarks} Marks` : '—'}
                  </td>
                  <td>
                    <button
                      className="ent-primary-btn"
                      onClick={() => {
                        setActiveSub(sub);
                        setGradeScore(sub.obtainedMarks || 90);
                        setGradeFeedback(sub.feedback || 'Great work!');
                      }}
                      style={{ fontSize: '0.72rem', padding: '4px 10px', background: sub.status === 'Graded' ? 'var(--bg-element)' : '#2563eb', color: sub.status === 'Graded' ? 'var(--text-primary)' : '#fff', border: '1px solid var(--border)' }}
                    >
                      {sub.status === 'Graded' ? 'Edit Grade' : 'Grade Submission'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 520, maxWidth: '90vw', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>Create Coursework Assignment</div>
              <button onClick={() => setShowCreateModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>
            <form onSubmit={handleCreateAssignment}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Assignment Title</label>
                  <input value={form.title || ''} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder="e.g. Microservices Architecture Design" required style={inputStyle} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Subject</label>
                    <select value={form.subjectCode || 'SE301'} onChange={e => setForm(p => ({ ...p, subjectCode: e.target.value }))} style={inputStyle}>
                      <option value="SE301">SE301 — Software Architecture</option>
                      <option value="SE305">SE305 — Full-Stack Web Eng</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Target Class</label>
                    <select value={form.className || 'SE-3A'} onChange={e => setForm(p => ({ ...p, className: e.target.value }))} style={inputStyle}>
                      <option value="SE-3A">SE-3A</option>
                      <option value="SE-3B">SE-3B</option>
                      <option value="SE-4A">SE-4A</option>
                    </select>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Due Date</label>
                    <input type="date" value={form.dueDate || ''} onChange={e => setForm(p => ({ ...p, dueDate: e.target.value }))} required style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Total Marks</label>
                    <input type="number" value={form.totalMarks || 100} onChange={e => setForm(p => ({ ...p, totalMarks: Number(e.target.value) }))} required style={inputStyle} />
                  </div>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Instructions</label>
                  <textarea rows={3} value={form.instructions || ''} onChange={e => setForm(p => ({ ...p, instructions: e.target.value }))} placeholder="Assignment requirements..." required style={{ ...inputStyle, resize: 'vertical' }} />
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                  <button type="button" className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setShowCreateModal(false)}>Cancel</button>
                  <button type="submit" className="ent-primary-btn" style={{ flex: 2, background: '#2563eb' }}>Publish Assignment</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Grade Modal */}
      {activeSub && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 460, maxWidth: '90vw', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem' }}>Grade Submission: {activeSub.studentName}</div>
              <button onClick={() => setActiveSub(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>
            <form onSubmit={handleGradeSubmission}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ fontSize: '0.83rem', color: 'var(--text-muted)' }}>
                  Submitted File: <strong>{activeSub.submittedFile}</strong> ({activeSub.submittedAt})
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Marks (Out of 100)</label>
                  <input type="number" value={gradeScore} onChange={e => setGradeScore(Number(e.target.value))} required style={inputStyle} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Feedback / Comments</label>
                  <textarea rows={3} value={gradeFeedback} onChange={e => setGradeFeedback(e.target.value)} placeholder="Provide constructive feedback..." style={{ ...inputStyle, resize: 'vertical' }} />
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                  <button type="button" className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setActiveSub(null)}>Cancel</button>
                  <button type="submit" className="ent-primary-btn" style={{ flex: 2, background: '#16a34a' }}>Save Grade</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </LecturerLayout>
  );
};
