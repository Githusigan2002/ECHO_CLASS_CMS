import React, { useState } from 'react';
import { StudentLayout } from '../../../layouts/StudentLayout';
import { studentPortalDataService, type StudentFeedbackEntry } from '../../../services/studentPortalDataService';
import { IconFeedback } from '../../../components/common/Icons';

export const StudentFeedbackPage: React.FC = () => {
  const [feedbackList, setFeedbackList] = useState<StudentFeedbackEntry[]>(() => studentPortalDataService.getFeedbackEntries());
  const [form, setForm]                 = useState({
    subjectCode: 'SE301',
    subjectName: 'Software Architecture & Design',
    lecturerName: 'Dr. Smith',
    rating: 5,
    comments: '',
  });
  const [success, setSuccess] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.comments) return;

    studentPortalDataService.addFeedback({
      subjectCode: form.subjectCode,
      subjectName: form.subjectName,
      lecturerName: form.lecturerName,
      rating: Number(form.rating),
      comments: form.comments,
    });

    setFeedbackList(studentPortalDataService.getFeedbackEntries());
    setSuccess(true);
    setForm(p => ({ ...p, comments: '' }));
    setTimeout(() => setSuccess(false), 3000);
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 14px', border: '1px solid var(--border)',
    borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)',
    fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit',
  };

  return (
    <StudentLayout title="Course Feedback">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Student Portal</span><span className="ent-breadcrumb-sep">›</span>
              <span>Course Feedback</span>
            </div>
            <div className="ent-page-title">Course & Subject Quality Feedback</div>
            <div className="ent-page-subtitle">Provide constructive feedback on subject curriculum, lab facilities, and learning support</div>
          </div>
        </div>

        {success && (
          <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid #16a34a', color: '#334155', padding: '10px 16px', borderRadius: 8, marginBottom: 20, fontSize: '0.875rem', fontWeight: 600 }}>
            Thank you! Your course feedback has been submitted successfully.
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
          {/* Submission Form */}
          <form onSubmit={handleSubmit} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 24 }}>
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)', marginBottom: 16 }}>
              Submit Course Feedback
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Select Subject</label>
                <select value={form.subjectCode} onChange={e => setForm(p => ({ ...p, subjectCode: e.target.value }))} style={inputStyle}>
                  <option value="SE301">SE301 — Software Architecture & Design</option>
                  <option value="SE302">SE302 — Cloud Native Engineering</option>
                  <option value="SE303">SE303 — DevOps & CI/CD Pipelines</option>
                  <option value="SE304">SE304 — Database Security & Governance</option>
                  <option value="SE305">SE305 — Full-Stack Web Engineering</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Overall Rating (1 to 5 Stars)</label>
                <select value={form.rating} onChange={e => setForm(p => ({ ...p, rating: Number(e.target.value) }))} style={inputStyle}>
                  <option value={5}> (5 - Outstanding Course)</option>
                  <option value={4}> (4 - Very Good)</option>
                  <option value={3}> (3 - Satisfactory)</option>
                  <option value={2}> (2 - Needs Improvement)</option>
                  <option value={1}> (1 - Poor Experience)</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Comments & Suggestions</label>
                <textarea rows={4} value={form.comments} onChange={e => setForm(p => ({ ...p, comments: e.target.value }))} placeholder="Share your experience with course materials, labs, or pace..." required style={{ ...inputStyle, resize: 'vertical' }} />
              </div>

              <button type="submit" className="ent-primary-btn" style={{ background: '#2563eb', marginTop: 10 }}>
                Submit Feedback
              </button>
            </div>
          </form>

          {/* History */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 24 }}>
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)', marginBottom: 16 }}>
              Previous Feedback Submissions
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {feedbackList.map(item => (
                <div key={item.id} style={{ padding: 14, background: 'var(--bg-element)', borderRadius: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontWeight: 700, fontSize: '0.85rem' }}>{item.subjectCode} — {item.subjectName}</span>
                    <span style={{ color: '#334155', fontSize: '0.8rem', fontWeight: 700 }}>{''.repeat(item.rating)}</span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 4 }}>"{item.comments}"</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 6 }}>Submitted on {item.date}</div>
                </div>
              ))}
              {feedbackList.length === 0 && (
                <div className="ent-empty" style={{ padding: '30px 0' }}>
                  <div className="ent-empty-icon"><IconFeedback size={28} /></div>
                  <div className="ent-empty-title">No previous feedback submitted</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </StudentLayout>
  );
};
