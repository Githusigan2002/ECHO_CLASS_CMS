import React, { useState } from 'react';
import { StudentLayout } from '../../../layouts/StudentLayout';
import { studentPortalDataService } from '../../../services/studentPortalDataService';
import { IconShield } from '../../../components/common/Icons';

export const StudentAnonymousFeedbackPage: React.FC = () => {
  const [form, setForm] = useState({
    lecturerName: 'Dr. Smith',
    subjectName: 'Software Architecture & Design',
    rating: 5,
    teachingQualityRating: 5,
    clarityRating: 4,
    comments: '',
  });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.comments) return;

    studentPortalDataService.addAnonymousFeedback({
      lecturerName: form.lecturerName,
      subjectName: form.subjectName,
      rating: Number(form.rating),
      teachingQualityRating: Number(form.teachingQualityRating),
      clarityRating: Number(form.clarityRating),
      comments: form.comments,
    });

    setSubmitted(true);
    setForm(p => ({ ...p, comments: '' }));
    setTimeout(() => setSubmitted(false), 3000);
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 14px', border: '1px solid var(--border)',
    borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)',
    fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit',
  };

  return (
    <StudentLayout title="Anonymous Lecturer Evaluation">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Student Portal</span><span className="ent-breadcrumb-sep">›</span>
              <span>Anonymous Evaluation</span>
            </div>
            <div className="ent-page-title">Anonymous Lecturer Evaluation</div>
            <div className="ent-page-subtitle">Evaluate lecturer teaching clarity and engagement with 100% identity protection</div>
          </div>
        </div>

        {/* Protection Banner */}
        <div style={{
          background: 'rgba(34,197,94,0.08)', border: '1px solid #16a34a',
          borderRadius: 12, padding: 18, marginBottom: 24, display: 'flex', alignItems: 'center', gap: 14
        }}>
          <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#16a34a', color: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <IconShield size={20} />
          </div>
          <div>
            <div style={{ fontWeight: 700, color: '#334155', fontSize: '0.95rem' }}>100% Identity Protection Guaranteed</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Your student ID, name, IP address, and credentials are never stored or displayed to faculty or university administration.
            </div>
          </div>
        </div>

        {submitted && (
          <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid #16a34a', color: '#334155', padding: '10px 16px', borderRadius: 8, marginBottom: 20, fontSize: '0.875rem', fontWeight: 600 }}>
            Anonymous evaluation submitted securely.
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 28, maxWidth: 680 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Lecturer</label>
              <select value={form.lecturerName} onChange={e => setForm(p => ({ ...p, lecturerName: e.target.value }))} style={inputStyle}>
                <option value="Dr. Smith">Dr. Smith (Software Architecture)</option>
                <option value="Prof. David Vance">Prof. David Vance (Cloud Native)</option>
                <option value="Dr. Sarah Chen">Dr. Sarah Chen (DevOps)</option>
                <option value="Mr. James Miller">Mr. James Miller (Database Security)</option>
                <option value="Dr. Michael Scott">Dr. Michael Scott (Full-Stack)</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Teaching Quality Rating</label>
              <select value={form.teachingQualityRating} onChange={e => setForm(p => ({ ...p, teachingQualityRating: Number(e.target.value) }))} style={inputStyle}>
                <option value={5}> (5 - Exceptional)</option>
                <option value={4}> (4 - Good)</option>
                <option value={3}> (3 - Average)</option>
                <option value={2}> (2 - Below Expectation)</option>
              </select>
            </div>
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Clarity of Explanation & Lecture Pacing</label>
            <select value={form.clarityRating} onChange={e => setForm(p => ({ ...p, clarityRating: Number(e.target.value) }))} style={inputStyle}>
              <option value={5}> (5 - Very Clear)</option>
              <option value={4}> (4 - Clear)</option>
              <option value={3}> (3 - Moderate)</option>
              <option value={2}> (2 - Unclear)</option>
            </select>
          </div>

          <div style={{ marginBottom: 24 }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Anonymous Feedback & Comments</label>
            <textarea rows={4} value={form.comments} onChange={e => setForm(p => ({ ...p, comments: e.target.value }))} placeholder="Provide honest, constructive feedback regarding teaching style, responsiveness, or lab sessions..." required style={{ ...inputStyle, resize: 'vertical' }} />
          </div>

          <button type="submit" className="ent-primary-btn" style={{ background: '#2563eb' }}>
            Submit Anonymous Evaluation
          </button>
        </form>
      </div>
    </StudentLayout>
  );
};
