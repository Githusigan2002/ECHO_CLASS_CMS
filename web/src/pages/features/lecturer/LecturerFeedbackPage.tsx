import React, { useMemo } from 'react';
import { LecturerLayout } from '../../../layouts/LecturerLayout';
import { studentPortalDataService } from '../../../services/studentPortalDataService';

export const LecturerFeedbackPage: React.FC = () => {
  const anonFeedback = useMemo(() => studentPortalDataService.getAnonymousFeedback(), []);
  useMemo(() => studentPortalDataService.getFeedbackEntries(), []);

  return (
    <LecturerLayout title="Course & Lecturer Feedback">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Lecturer Console</span><span className="ent-breadcrumb-sep">›</span>
              <span>Course Feedback</span>
            </div>
            <div className="ent-page-title">Student Evaluation & Course Feedback</div>
            <div className="ent-page-subtitle">View student ratings, teaching clarity scores, and anonymous evaluation comments</div>
          </div>
        </div>

        {/* Rating Analytics */}
        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 24 }}>
          {[
            { label: 'Overall Faculty Rating', value: '4.85 / 5.0', color: '#334155', bg: '#f1f5f9', sub: '98% Positive Feedback' },
            { label: 'Teaching Quality Score', value: '4.90 / 5.0', color: '#334155', bg: '#f1f5f9', sub: 'Clarity & Engagement' },
            { label: 'Total Evaluators',       value: '64 Evaluations', color: '#334155', bg: '#f1f5f9', sub: 'SE301 & SE305 Cohorts' },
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

        {/* Anonymous Evaluation Comments */}
        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 22, marginBottom: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
              Anonymous Student Evaluations (Identity Protected)
            </div>
            <span className="ent-badge ent-badge-info">100% Anonymous</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {anonFeedback.length > 0 ? (
              anonFeedback.map(fb => (
                <div key={fb.id} style={{ padding: 14, background: 'var(--bg-element)', borderRadius: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontWeight: 700, fontSize: '0.85rem' }}>{fb.subjectName}</span>
                    <span style={{ color: '#334155', fontSize: '0.8rem', fontWeight: 700 }}>{''.repeat(fb.rating)}</span>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 4 }}>"{fb.comments}"</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 6 }}>Teaching Quality: {fb.teachingQualityRating}/5 · Clarity: {fb.clarityRating}/5 · {fb.submittedAt}</div>
                </div>
              ))
            ) : (
              <div style={{ padding: 14, background: 'var(--bg-element)', borderRadius: 10 }}>
                <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>SE301 Software Architecture & Design</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 4 }}>"Dr. Smith explains complex microservice architectural patterns exceptionally well. The lab diagrams were super helpful!"</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 6 }}>Teaching Quality: 5/5 · Clarity: 5/5 · 2026-08-01 14:20</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </LecturerLayout>
  );
};
