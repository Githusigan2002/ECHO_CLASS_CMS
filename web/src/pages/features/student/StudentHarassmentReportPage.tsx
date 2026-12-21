import React, { useState } from 'react';
import { StudentLayout } from '../../../layouts/StudentLayout';
import { studentPortalDataService, type HarassmentReport } from '../../../services/studentPortalDataService';
import { IconShield, IconPlus } from '../../../components/common/Icons';

export const StudentHarassmentReportPage: React.FC = () => {
  const [reports, setReports] = useState<HarassmentReport[]>(() => studentPortalDataService.getHarassmentReports());
  const [showModal, setShowModal] = useState(false);
  const [form, setForm]           = useState({
    category: 'Bullying / Intimidation' as HarassmentReport['category'],
    description: '',
    incidentDate: new Date().toISOString().split('T')[0],
    evidenceFile: '',
  });
  const [submittedCase, setSubmittedCase] = useState<HarassmentReport | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.description) return;

    const newReport = studentPortalDataService.addHarassmentReport({
      category: form.category,
      description: form.description,
      incidentDate: form.incidentDate,
      evidenceFile: form.evidenceFile || undefined,
    });

    setReports(studentPortalDataService.getHarassmentReports());
    setSubmittedCase(newReport);
    setShowModal(false);
    setForm({ category: 'Bullying / Intimidation', description: '', incidentDate: new Date().toISOString().split('T')[0], evidenceFile: '' });
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 14px', border: '1px solid var(--border)',
    borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)',
    fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit',
  };

  return (
    <StudentLayout title="Confidential Harassment Report">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Student Portal</span><span className="ent-breadcrumb-sep">›</span>
              <span>Harassment Report</span>
            </div>
            <div className="ent-page-title">Confidential Student Welfare & Safeguarding</div>
            <div className="ent-page-subtitle">Report harassment, bullying, or academic bias confidentially to university welfare officers</div>
          </div>
          <button className="ent-primary-btn" onClick={() => setShowModal(true)} style={{ background: '#dc2626' }}>
            <IconPlus size={14} /> File Confidential Report
          </button>
        </div>

        {submittedCase && (
          <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid #16a34a', color: '#334155', padding: 16, borderRadius: 10, marginBottom: 20 }}>
            <div style={{ fontWeight: 800 }}>Confidential Report Submitted Successfully</div>
            <div style={{ fontSize: '0.83rem', marginTop: 4 }}>Case Reference Number: <strong>{submittedCase.caseRef}</strong>. Our student welfare team will review this case within 24 hours.</div>
          </div>
        )}

        {/* Existing Reports List */}
        <div className="ent-table-wrapper">
          <div className="ent-toolbar">
            <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>My Reported Cases & Status</span>
          </div>

          <table className="ent-table">
            <thead>
              <tr>
                <th>Case Ref</th>
                <th>Category</th>
                <th>Incident Date</th>
                <th>Submission Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {reports.map(r => (
                <tr key={r.id}>
                  <td style={{ fontFamily: 'monospace', fontWeight: 800, color: '#334155' }}>{r.caseRef}</td>
                  <td>
                    <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{r.category}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{r.description.slice(0, 60)}...</div>
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{r.incidentDate}</td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{r.submittedAt}</td>
                  <td>
                    <span className={`ent-badge ${r.status === 'Resolution Actioned' ? 'ent-badge-active' : r.status === 'Under Investigation' ? 'ent-badge-inactive' : 'ent-badge-info'}`}>
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
              {reports.length === 0 && (
                <tr>
                  <td colSpan={5}>
                    <div className="ent-empty">
                      <div className="ent-empty-icon"><IconShield size={28} /></div>
                      <div className="ent-empty-title">No confidential reports filed</div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 540, maxWidth: '90vw', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem', color: '#334155' }}>
                File Confidential Harassment Report
              </div>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>

            <form onSubmit={handleSubmit}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Incident Category</label>
                  <select value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value as HarassmentReport['category'] }))} style={inputStyle}>
                    <option value="Bullying / Intimidation">Bullying / Intimidation</option>
                    <option value="Verbal Harassment">Verbal Harassment</option>
                    <option value="Academic Bias">Academic Bias / Discrimination</option>
                    <option value="Cyber Harassment">Cyber Harassment</option>
                    <option value="Other">Other Violation</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Incident Date</label>
                  <input type="date" value={form.incidentDate} onChange={e => setForm(p => ({ ...p, incidentDate: e.target.value }))} required style={inputStyle} />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Detailed Incident Description</label>
                  <textarea rows={4} value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} placeholder="Provide accurate details regarding what occurred, location, and individuals involved..." required style={{ ...inputStyle, resize: 'vertical' }} />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Supporting Evidence / Document Reference (Optional)</label>
                  <input type="text" value={form.evidenceFile} onChange={e => setForm(p => ({ ...p, evidenceFile: e.target.value }))} placeholder="e.g. screenshot_evidence.png or email_thread.pdf" style={inputStyle} />
                </div>

                <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                  <button type="button" className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" style={{ flex: 2, padding: '10px', background: '#dc2626', color: '#334155', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontFamily: 'inherit' }}>
                    Submit Confidential Report
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </StudentLayout>
  );
};
