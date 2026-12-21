import React, { useState } from 'react';
import { StudentLayout } from '../../../layouts/StudentLayout';
import { studentPortalDataService, type PracticalExercise } from '../../../services/studentPortalDataService';
import { IconBook } from '../../../components/common/Icons';

export const StudentPracticalsPage: React.FC = () => {
  const [practicals, setPracticals] = useState<PracticalExercise[]>(() => studentPortalDataService.getPracticals());
  const [activePrac, setActivePrac]   = useState<PracticalExercise | null>(null);
  const [uploadFile, setUploadFile]   = useState('');
  const [submitDone, setSubmitDone]   = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePrac || !uploadFile) return;
    const updated = studentPortalDataService.submitPractical(activePrac.id, uploadFile);
    if (updated) setPracticals(studentPortalDataService.getPracticals());
    setSubmitDone(true);
    setTimeout(() => {
      setSubmitDone(false);
      setActivePrac(null);
      setUploadFile('');
    }, 1500);
  };

  return (
    <StudentLayout title="Practical Lab Exercises">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Student Portal</span><span className="ent-breadcrumb-sep">›</span>
              <span>Practical Exercises</span>
            </div>
            <div className="ent-page-title">Practical Lab Exercises</div>
            <div className="ent-page-subtitle">Submit practical lab code, execution logs, and query optimization scripts</div>
          </div>
        </div>

        <div className="ent-table-wrapper">
          <table className="ent-table">
            <thead>
              <tr>
                <th>Exercise Title</th>
                <th>Subject</th>
                <th>Due Date</th>
                <th>Total Marks</th>
                <th>Status</th>
                <th>Score</th>
                <th>Action</th>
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
                  <td style={{ fontSize: '0.83rem', fontWeight: 700, color: '#334155' }}>{p.dueDate}</td>
                  <td style={{ fontWeight: 700 }}>{p.totalMarks} Marks</td>
                  <td>
                    <span className={`ent-badge ${p.status === 'Graded' ? 'ent-badge-active' : p.status === 'Submitted' ? 'ent-badge-info' : 'ent-badge-inactive'}`}>
                      {p.status}
                    </span>
                  </td>
                  <td style={{ fontWeight: 800, color: '#334155' }}>
                    {p.obtainedMarks !== undefined ? `${p.obtainedMarks} / ${p.totalMarks}` : `— / ${p.totalMarks}`}
                  </td>
                  <td>
                    <button className="ent-primary-btn" onClick={() => setActivePrac(p)} style={{ fontSize: '0.75rem', padding: '4px 10px', background: p.status === 'Pending' ? '#2563eb' : 'var(--bg-element)', color: p.status === 'Pending' ? '#fff' : 'var(--text-primary)', border: '1px solid var(--border)' }}>
                      {p.status === 'Pending' ? 'Submit Code' : 'View Details'}
                    </button>
                  </td>
                </tr>
              ))}
              {practicals.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="ent-empty">
                      <div className="ent-empty-icon"><IconBook size={28} /></div>
                      <div className="ent-empty-title">No practical exercises assigned</div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {activePrac && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 500, maxWidth: '90vw', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
                {activePrac.title}
              </div>
              <button onClick={() => setActivePrac(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>

            <div style={{ background: 'var(--bg-element)', padding: 14, borderRadius: 8, marginBottom: 20, fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
              <strong>Lab Instructions:</strong> {activePrac.instructions}
              <div style={{ marginTop: 8, fontWeight: 700, color: '#334155' }}>Subject: {activePrac.subjectName} ({activePrac.subjectCode})</div>
            </div>

            {activePrac.status === 'Graded' ? (
              <div style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid #16a34a', padding: 16, borderRadius: 10 }}>
                <div style={{ fontWeight: 800, color: '#334155', fontSize: '1.1rem' }}>Score: {activePrac.obtainedMarks} / {activePrac.totalMarks}</div>
                <div style={{ fontSize: '0.83rem', marginTop: 6 }}><strong>Feedback:</strong> {activePrac.feedback}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 6 }}>Submitted File: {activePrac.submittedFile}</div>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                {submitDone && (
                  <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid #16a34a', color: '#334155', padding: '8px 12px', borderRadius: 8, marginBottom: 14, fontSize: '0.83rem', fontWeight: 600 }}>
                    Practical file submitted successfully!
                  </div>
                )}
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Practical Code / Log File Name</label>
                  <input
                    type="text"
                    value={uploadFile}
                    onChange={e => setUploadFile(e.target.value)}
                    placeholder="e.g. github_actions_pipeline_lab4.yml"
                    required
                    style={{ width: '100%', padding: '10px 14px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', outline: 'none', fontFamily: 'inherit', fontSize: '0.875rem' }}
                  />
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setActivePrac(null)}>Cancel</button>
                  <button type="submit" className="ent-primary-btn" style={{ flex: 2, background: '#2563eb' }}>Submit Practical File</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </StudentLayout>
  );
};
