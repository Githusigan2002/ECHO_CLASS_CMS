import React, { useState, useMemo } from 'react';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { adminDataService, type HarassmentReport } from '../../../services/adminDataService';

const priorityColors: Record<string, string> = { Low: '#94a3b8', Medium: '#f59e0b', High: '#ef4444', Critical: '#7f1d1d' };
const statusColors:   Record<string, string> = { Submitted: '#1E3A5F', 'Under Review': '#B45309', Investigating: '#B91C1C', Resolved: '#15803D', Dismissed: '#6B7280' };

export const HarassmentReportsPage: React.FC = () => {
  const [reports, setReports] = useState<HarassmentReport[]>(() => adminDataService.getHarassmentReports());
  const [search, setSearch]     = useState('');
  const [filterStatus, setFS]   = useState('All');
  const [filterPriority, setFP] = useState('All');
  const [selected, setSelected] = useState<HarassmentReport | null>(null);

  const filtered = useMemo(() => reports.filter(r => {
    const ms = r.reportCode.toLowerCase().includes(search.toLowerCase()) ||
      r.category.toLowerCase().includes(search.toLowerCase());
    const mStatus   = filterStatus   === 'All' || r.status   === filterStatus;
    const mPriority = filterPriority === 'All' || r.priority === filterPriority;
    return ms && mStatus && mPriority;
  }), [reports, search, filterStatus, filterPriority]);

  const updateStatus = (id: string, status: HarassmentReport['status']) => {
    const updated = reports.map(r => r.id === id ? { ...r, status } : r);
    setReports(updated);
    adminDataService.saveHarassmentReports(updated);
    if (selected?.id === id) setSelected(r => r ? { ...r, status } : null);
  };

  return (
    <AdminLayout title="Harassment Reports">
      <div className="ent-page">
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Reports</span><span className="ent-breadcrumb-sep">›</span><span>Harassment</span>
            </div>
            <div className="ent-page-title">Harassment Reports</div>
            <div className="ent-page-subtitle">Confidential reports — handle with strict data privacy protocols</div>
          </div>
          <span className="ent-badge ent-badge-danger" style={{ alignSelf: 'center', fontSize: '0.8rem', padding: '6px 14px' }}>
            Confidential Module
          </span>
        </div>

        {/* Warning Banner */}
        <div style={{
          background: 'rgba(239,68,68,0.06)',
          border: '1px solid rgba(239,68,68,0.2)',
          borderRadius: 12, padding: '14px 20px',
          display: 'flex', alignItems: 'center', gap: 12,
          marginBottom: 20,
        }}>
          
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.875rem', color: '#334155', marginBottom: 2 }}>Sensitive Data Warning</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              All information in this module is strictly confidential. Access is logged. Unauthorized disclosure is a disciplinary offence.
            </div>
          </div>
        </div>

        <div className="ent-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {[
            { label: 'Total Reports',   value: reports.length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Investigating',   value: reports.filter(r => r.status === 'Investigating').length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'High Priority',   value: reports.filter(r => r.priority === 'High' || r.priority === 'Critical').length, color: '#334155', bg: '#f1f5f9', icon: '' },
            { label: 'Resolved',        value: reports.filter(r => r.status === 'Resolved').length, color: '#334155', bg: '#f1f5f9', icon: '' },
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

        <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 360px' : '1fr', gap: 16 }}>
          <div className="ent-table-wrapper">
            <div className="ent-toolbar">
              <div className="ent-toolbar-left">
                <div className="ent-search">
                  
                  <input placeholder="Search by code or category..." value={search} onChange={e => setSearch(e.target.value)} />
                </div>
                <select value={filterStatus} onChange={e => setFS(e.target.value)} className="ent-filter-btn" style={{ cursor: 'pointer' }}>
                  <option>All</option><option>Submitted</option><option>Under Review</option><option>Investigating</option><option>Resolved</option><option>Dismissed</option>
                </select>
                <select value={filterPriority} onChange={e => setFP(e.target.value)} className="ent-filter-btn" style={{ cursor: 'pointer' }}>
                  <option>All</option><option>Low</option><option>Medium</option><option>High</option><option>Critical</option>
                </select>
              </div>
              <div className="ent-toolbar-right">
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{filtered.length} reports</span>
              </div>
            </div>
            <table className="ent-table">
              <thead>
                <tr>
                  <th>Report Code</th>
                  <th>Category</th>
                  <th>Reported Against</th>
                  <th>Role</th>
                  <th>Incident Date</th>
                  <th>Reported Date</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Assigned To</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(r => (
                  <tr key={r.id} onClick={() => setSelected(s => s?.id === r.id ? null : r)}
                    style={{ cursor: 'pointer', background: selected?.id === r.id ? 'rgba(99,102,241,0.05)' : '' }}>
                    <td><span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#334155' }}>{r.reportCode}</span></td>
                    <td style={{ fontSize: '0.83rem', fontWeight: 600 }}>{r.category}</td>
                    <td style={{ fontSize: '0.83rem', color: 'var(--text-muted)' }}>{r.reportedAgainst}</td>
                    <td>
                      <span className="ent-badge ent-badge-secondary">{r.reportedAgainstRole}</span>
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{r.incidentDate}</td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{r.reportedDate}</td>
                    <td>
                      <span className="ent-badge" style={{ background: `${priorityColors[r.priority]}15`, color: priorityColors[r.priority], fontWeight: 700 }}>
                        {r.priority}
                      </span>
                    </td>
                    <td>
                      <select value={r.status} onClick={e => e.stopPropagation()} onChange={e => updateStatus(r.id, e.target.value as HarassmentReport['status'])}
                        style={{ padding: '4px 8px', border: '1px solid var(--border)', borderRadius: 6, background: 'var(--bg-element)', color: statusColors[r.status], fontSize: '0.75rem', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600 }}>
                        <option>Submitted</option><option>Under Review</option><option>Investigating</option><option>Resolved</option><option>Dismissed</option>
                      </select>
                    </td>
                    <td style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{r.assignedTo || '—'}</td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr><td colSpan={9}>
                    <div className="ent-empty"><div className="ent-empty-title">No reports found</div></div>
                  </td></tr>
                )}
              </tbody>
            </table>
            <div className="ent-pagination">
              <span>Showing {filtered.length} of {reports.length} reports</span>
              <div className="ent-pagination-controls"><button className="ent-page-btn active">1</button></div>
            </div>
          </div>

          {/* Detail Panel */}
          {selected && (
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 20, alignSelf: 'flex-start', position: 'sticky', top: 80 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
                <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>Report Detail</div>
                <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: 16 }}></button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Report Code</div>
                  <div style={{ fontFamily: 'monospace', fontWeight: 700, color: '#334155' }}>{selected.reportCode}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Category</div>
                  <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{selected.category}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Description</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.5, background: 'var(--bg-element)', padding: '10px 12px', borderRadius: 8 }}>
                    {selected.description}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Assigned To</div>
                  <div style={{ fontSize: '0.875rem' }}>{selected.assignedTo || 'Unassigned'}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Anonymous</div>
                  <span className={`ent-badge ${selected.isAnonymous ? 'ent-badge-secondary' : 'ent-badge-info'}`}>
                    {selected.isAnonymous ? 'Anonymous' : 'Named'}
                  </span>
                </div>
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 8 }}>Update Status</div>
                  <select value={selected.status} onChange={e => updateStatus(selected.id, e.target.value as HarassmentReport['status'])}
                    style={{ width: '100%', padding: '9px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit' }}>
                    <option>Submitted</option><option>Under Review</option><option>Investigating</option><option>Resolved</option><option>Dismissed</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
};
