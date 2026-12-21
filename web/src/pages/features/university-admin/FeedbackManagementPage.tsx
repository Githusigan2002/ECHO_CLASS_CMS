import React, { useState, useMemo } from 'react';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { adminDataService, type FeedbackReport } from '../../../services/adminDataService';

const StarRating: React.FC<{ value: number }> = ({ value }) => (
  <div style={{ display: 'flex', gap: 2 }}>
    {[1,2,3,4,5].map(i => (
      <span key={i} style={{ fontSize: 12, color: i <= value ? '#f59e0b' : 'var(--border-strong)' }}></span>
    ))}
  </div>
);

export const FeedbackManagementPage: React.FC = () => {
  const [feedback, setFeedback] = useState<FeedbackReport[]>(() => adminDataService.getFeedback());
  const [search, setSearch]       = useState('');
  const [filterStatus, setFS]     = useState('All');
  const [filterType, setFT]       = useState('All');
  const [confirmDelete, setCD]    = useState<string | null>(null);

  const filtered = useMemo(() => feedback.filter(f => {
    const ms = f.subject.toLowerCase().includes(search.toLowerCase()) ||
      f.lecturerName.toLowerCase().includes(search.toLowerCase());
    const mStatus = filterStatus === 'All' || f.status === filterStatus;
    const mType   = filterType   === 'All' || f.type   === filterType;
    return ms && mStatus && mType;
  }), [feedback, search, filterStatus, filterType]);

  const updateStatus = (id: string, status: FeedbackReport['status']) => {
    const updated = feedback.map(f => f.id === id ? { ...f, status } : f);
    setFeedback(updated);
    adminDataService.saveFeedback(updated);
  };

  const deleteItem = (id: string) => {
    const u = feedback.filter(f => f.id !== id);
    setFeedback(u);
    adminDataService.saveFeedback(u);
    setCD(null);
  };

  const avgRating = feedback.length ? (feedback.reduce((a, f) => a + f.rating, 0) / feedback.length).toFixed(1) : '0.0';

  return (
    <AdminLayout title="Feedback">
      <div className="ent-page">
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Reports</span><span className="ent-breadcrumb-sep">›</span><span>Feedback</span>
            </div>
            <div className="ent-page-title">Feedback Management</div>
            <div className="ent-page-subtitle">Review lecturer and course feedback from students</div>
          </div>
          <button className="ent-secondary-btn">Export Report</button>
        </div>

        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {[
            { label: 'Total Feedback', value: feedback.length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Avg Rating',     value: `${avgRating} / 5.0`, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Open',           value: feedback.filter(f => f.status === 'Open').length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Resolved',       value: feedback.filter(f => f.status === 'Resolved').length, color: '#334155', bg: '#f1f5f9', icon: '' },
          ].map(s => (
            <div key={s.label} className="ent-stat-card">
              <div className="ent-stat-accent" style={{ background: s.color }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div><div className="ent-stat-label">{s.label}</div><div className="ent-stat-value" style={{ marginTop: 6 }}>{s.value}</div></div>
                <div className="ent-stat-icon" style={{ background: s.bg, fontSize: 18 }}>{s.icon}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="ent-table-wrapper">
          <div className="ent-toolbar">
            <div className="ent-toolbar-left">
              <div className="ent-search">
                
                <input placeholder="Search feedback..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <select value={filterType} onChange={e => setFT(e.target.value)} className="ent-filter-btn" style={{ cursor: 'pointer' }}>
                <option>All</option><option>Lecturer Feedback</option><option>Course Feedback</option><option>Platform Feedback</option>
              </select>
              <select value={filterStatus} onChange={e => setFS(e.target.value)} className="ent-filter-btn" style={{ cursor: 'pointer' }}>
                <option>All</option><option>Open</option><option>Reviewed</option><option>Resolved</option>
              </select>
            </div>
            <div className="ent-toolbar-right">
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{filtered.length} records</span>
            </div>
          </div>
          <table className="ent-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Subject</th>
                <th>Lecturer</th>
                <th>Batch</th>
                <th>Rating</th>
                <th>Comment</th>
                <th>Date</th>
                <th>Anonymous</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(f => (
                <tr key={f.id}>
                  <td>
                    <span className="ent-badge ent-badge-info" style={{ whiteSpace: 'nowrap' }}>{f.type}</span>
                  </td>
                  <td style={{ fontSize: '0.83rem', fontWeight: 600, maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.subject}</td>
                  <td style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>{f.lecturerName}</td>
                  <td style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{f.batchName}</td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <StarRating value={f.rating} />
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)' }}>{f.rating}/5</span>
                    </div>
                  </td>
                  <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.78rem', color: 'var(--text-muted)' }} title={f.comment}>{f.comment}</td>
                  <td style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{f.date}</td>
                  <td>
                    <span className={`ent-badge ${f.isAnonymous ? 'ent-badge-secondary' : 'ent-badge-info'}`}>
                      {f.isAnonymous ? 'Anonymous' : 'Named'}
                    </span>
                  </td>
                  <td>
                    <select value={f.status} onChange={e => updateStatus(f.id, e.target.value as FeedbackReport['status'])}
                      style={{ padding: '4px 8px', border: '1px solid var(--border)', borderRadius: 6, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.75rem', cursor: 'pointer', fontFamily: 'inherit' }}>
                      <option>Open</option><option>Reviewed</option><option>Resolved</option>
                    </select>
                  </td>
                  <td>
                    <button className="ent-action-btn danger" onClick={() => setCD(f.id)}>Delete</button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={10}>
                  <div className="ent-empty"><div className="ent-empty-title">No feedback found</div></div>
                </td></tr>
              )}
            </tbody>
          </table>
          <div className="ent-pagination">
            <span>Showing {filtered.length} of {feedback.length} feedback entries</span>
            <div className="ent-pagination-controls"><button className="ent-page-btn active">1</button></div>
          </div>
        </div>
      </div>

      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 24, width: 360, textAlign: 'center', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            
            <div style={{ fontFamily: 'Outfit', fontWeight: 700, marginBottom: 16 }}>Delete Feedback?</div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setCD(null)}>Cancel</button>
              <button onClick={() => deleteItem(confirmDelete)} style={{ flex: 1, padding: '8px', background: '#ef4444', color: '#334155', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontFamily: 'inherit' }}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
