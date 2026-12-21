import React, { useState, useMemo } from 'react';
import { StudentLayout } from '../../../layouts/StudentLayout';
import { studentPortalDataService } from '../../../services/studentPortalDataService';
import { IconBook, IconSearch } from '../../../components/common/Icons';

export const StudentLearningResourcesPage: React.FC = () => {
  const [resources]           = useState(() => studentPortalDataService.getResources());
  const [search, setSearch]   = useState('');
  const [filterType, setFilterType] = useState('All');
  const [filterSubject, setFilterSubject] = useState('All');
  const [previewItem, setPreviewItem]     = useState<string | null>(null);

  const subjects = useMemo(() => ['All', ...new Set(resources.map(r => r.subjectCode))], [resources]);

  const filtered = useMemo(() => {
    return resources.filter(r => {
      const matchSearch =
        r.title.toLowerCase().includes(search.toLowerCase()) ||
        r.subjectName.toLowerCase().includes(search.toLowerCase()) ||
        r.lecturerName.toLowerCase().includes(search.toLowerCase());
      const matchType    = filterType === 'All' || r.type === filterType;
      const matchSubject = filterSubject === 'All' || r.subjectCode === filterSubject;
      return matchSearch && matchType && matchSubject;
    });
  }, [resources, search, filterType, filterSubject]);

  return (
    <StudentLayout title="Learning Resources">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Student Portal</span><span className="ent-breadcrumb-sep">›</span>
              <span>Learning Resources</span>
            </div>
            <div className="ent-page-title">Course Learning Repository</div>
            <div className="ent-page-subtitle">Access lecture slides, reading materials, code snippets, notes, and video recordings</div>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="ent-table-wrapper">
          <div className="ent-toolbar">
            <div className="ent-toolbar-left">
              <div className="ent-search">
                <IconSearch size={15} />
                <input placeholder="Search title, subject, lecturer..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <select value={filterType} onChange={e => setFilterType(e.target.value)} className="ent-filter-btn">
                <option value="All">All Resource Types</option>
                <option value="PDF">PDF Documents</option>
                <option value="Slides">Presentation Slides</option>
                <option value="Notes">Lecture Notes</option>
                <option value="Video">Video Lectures</option>
              </select>
              <select value={filterSubject} onChange={e => setFilterSubject(e.target.value)} className="ent-filter-btn">
                {subjects.map(s => <option key={s} value={s}>{s === 'All' ? 'All Subjects' : s}</option>)}
              </select>
            </div>
            <div className="ent-toolbar-right">
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{filtered.length} files available</span>
            </div>
          </div>

          <table className="ent-table">
            <thead>
              <tr>
                <th>Resource Title</th>
                <th>Subject</th>
                <th>Format</th>
                <th>File Size</th>
                <th>Uploaded By</th>
                <th>Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(r => (
                <tr key={r.id}>
                  <td>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{r.title}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>{r.subjectName}</div>
                  </td>
                  <td><span className="ent-badge ent-badge-info">{r.subjectCode}</span></td>
                  <td><span className="ent-badge ent-badge-secondary" style={{ fontWeight: 700 }}>{r.type}</span></td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{r.fileSize}</td>
                  <td style={{ fontSize: '0.83rem', fontWeight: 600 }}>{r.lecturerName}</td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{r.uploadDate}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        onClick={() => alert(`Downloading ${r.title} (${r.fileSize})...`)}
                        style={{ padding: '4px 10px', background: '#2563eb', color: '#334155', border: 'none', borderRadius: 6, fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}
                      >
                        Download
                      </button>
                      <button
                        onClick={() => setPreviewItem(r.title)}
                        style={{ padding: '4px 10px', background: 'var(--bg-element)', color: 'var(--text-primary)', border: '1px solid var(--border)', borderRadius: 6, fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}
                      >
                        Preview
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="ent-empty">
                      <div className="ent-empty-icon"><IconBook size={28} /></div>
                      <div className="ent-empty-title">No learning resources found matching filters</div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {previewItem && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 560, maxWidth: '90vw', boxShadow: '0 25px 60px rgba(0,0,0,0.3)', textAlign: 'center' }}>
            <div style={{ fontWeight: 800, fontFamily: 'Outfit', fontSize: '1.1rem', marginBottom: 12 }}>Resource Preview: {previewItem}</div>
            <div style={{ height: 200, background: 'var(--bg-element)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              [ Document / PDF Reader Preview Component Active ]
            </div>
            <button className="ent-primary-btn" onClick={() => setPreviewItem(null)} style={{ marginTop: 20, background: '#2563eb' }}>
              Close Preview
            </button>
          </div>
        </div>
      )}
    </StudentLayout>
  );
};
