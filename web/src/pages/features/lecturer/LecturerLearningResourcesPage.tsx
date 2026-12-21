import React, { useState } from 'react';
import { LecturerLayout } from '../../../layouts/LecturerLayout';
import { lecturerPortalDataService, type LecturerResource } from '../../../services/lecturerPortalDataService';
import { IconBook, IconPlus, IconTrash } from '../../../components/common/Icons';

export const LecturerLearningResourcesPage: React.FC = () => {
  const [resources, setResources] = useState<LecturerResource[]>(() => lecturerPortalDataService.getResources());
  const [showModal, setShowModal]   = useState(false);
  const [form, setForm]             = useState({
    title: '',
    subjectCode: 'SE301',
    subjectName: 'Software Architecture & Design',
    type: 'PDF' as LecturerResource['type'],
    fileSize: '5.2 MB',
  });

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title) return;

    lecturerPortalDataService.addResource({
      title: form.title,
      subjectCode: form.subjectCode,
      subjectName: form.subjectName,
      type: form.type,
      fileSize: form.fileSize,
      fileUrl: '#',
    });

    setResources(lecturerPortalDataService.getResources());
    setShowModal(false);
    setForm({ title: '', subjectCode: 'SE301', subjectName: 'Software Architecture & Design', type: 'PDF', fileSize: '5.2 MB' });
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Delete this learning resource file?')) {
      lecturerPortalDataService.deleteResource(id);
      setResources(lecturerPortalDataService.getResources());
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '9px 12px', border: '1px solid var(--border)',
    borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)',
    fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit',
  };

  return (
    <LecturerLayout title="Learning Resources Repository">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Lecturer Console</span><span className="ent-breadcrumb-sep">›</span>
              <span>Learning Resources</span>
            </div>
            <div className="ent-page-title">Course Material Repository</div>
            <div className="ent-page-subtitle">Upload lecture slides, reading materials, code snippets, notes, and video walkthroughs</div>
          </div>
          <button className="ent-primary-btn" onClick={() => setShowModal(true)} style={{ background: '#2563eb' }}>
            <IconPlus size={14} /> Upload New Material
          </button>
        </div>

        <div className="ent-table-wrapper">
          <table className="ent-table">
            <thead>
              <tr>
                <th>Resource Title</th>
                <th>Subject</th>
                <th>Format</th>
                <th>File Size</th>
                <th>Upload Date</th>
                <th>Downloads</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {resources.map(r => (
                <tr key={r.id}>
                  <td>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{r.title}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>{r.subjectName}</div>
                  </td>
                  <td><span className="ent-badge ent-badge-info">{r.subjectCode}</span></td>
                  <td><span className="ent-badge ent-badge-secondary" style={{ fontWeight: 700 }}>{r.type}</span></td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{r.fileSize}</td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{r.uploadDate}</td>
                  <td style={{ fontWeight: 700, color: '#334155' }}>{r.downloadCount} Downloads</td>
                  <td>
                    <button className="ent-action-btn danger" onClick={() => handleDelete(r.id)} title="Delete Resource">
                      <IconTrash size={14} />
                    </button>
                  </td>
                </tr>
              ))}
              {resources.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="ent-empty">
                      <div className="ent-empty-icon"><IconBook size={28} /></div>
                      <div className="ent-empty-title">No resources uploaded</div>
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
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem' }}>Upload Learning Resource</div>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>
            <form onSubmit={handleUpload}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Material Title</label>
                  <input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder="e.g. Lecture 06: Distributed Caching" required style={inputStyle} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Subject</label>
                    <select value={form.subjectCode} onChange={e => setForm(p => ({ ...p, subjectCode: e.target.value }))} style={inputStyle}>
                      <option value="SE301">SE301 - Software Architecture</option>
                      <option value="SE305">SE305 - Full-Stack Web Eng</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Format Type</label>
                    <select value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value as LecturerResource['type'] }))} style={inputStyle}>
                      <option value="PDF">PDF Document</option>
                      <option value="Slides">Presentation Slides</option>
                      <option value="Notes">Lecture Notes</option>
                      <option value="Video">Video Walkthrough</option>
                    </select>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                  <button type="button" className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="ent-primary-btn" style={{ flex: 2, background: '#2563eb' }}>Upload File</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </LecturerLayout>
  );
};
