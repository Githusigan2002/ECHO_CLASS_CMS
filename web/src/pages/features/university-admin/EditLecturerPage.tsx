import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { lecturerService, type Lecturer } from '../../../services/lecturerService';

export const EditLecturerPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [lecturer, setLecturer] = useState<Lecturer | null>(null);
  const [form, setForm] = useState<Partial<Lecturer>>({});

  useEffect(() => {
    if (id) {
      void lecturerService.getLecturerById(id).then((found) => {
        setLecturer(found);
        setForm(found);
      });
    }
  }, [id]);

  if (!lecturer) {
    return (
      <AdminLayout title="Edit Lecturer">
        <div className="ent-page">
          <div className="ent-empty">
            <div className="ent-empty-title">Lecturer not found</div>
            <button className="ent-primary-btn" onClick={() => navigate('/admin/lecturers')}>Back to Lecturers</button>
          </div>
        </div>
      </AdminLayout>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;

    const { id: ignoredId, name: ignoredName, department: ignoredDepartment, createdAt: ignoredCreatedAt, ...payload } = form;
    void ignoredId; void ignoredName; void ignoredDepartment; void ignoredCreatedAt;
    await lecturerService.updateLecturer(id, { ...payload, status: String(form.status || 'Active').toLowerCase().replace(' ', '_') });

    navigate('/admin/lecturers');
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 14px', border: '1px solid var(--border)',
    borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)',
    fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit',
  };

  return (
    <AdminLayout title="Edit Lecturer">
      <div className="ent-page">
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>People</span><span className="ent-breadcrumb-sep">›</span>
              <span>Lecturers</span><span className="ent-breadcrumb-sep">›</span>
              <span>Edit</span>
            </div>
            <div className="ent-page-title">Edit Lecturer Profile</div>
            <div className="ent-page-subtitle">Update record for {lecturer.name}</div>
          </div>
          <button className="ent-secondary-btn" onClick={() => navigate('/admin/lecturers')}>
            ← Back to Lecturers
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 28, maxWidth: 720 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Title</label>
              <select value={form.title || 'Dr.'} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} style={inputStyle}>
                <option>Dr.</option><option>Prof.</option><option>Mr.</option><option>Ms.</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Lecturer ID</label>
              <input value={form.lecturerId || ''} onChange={e => setForm(p => ({ ...p, lecturerId: e.target.value }))} required style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>First Name</label>
              <input value={form.firstName || ''} onChange={e => setForm(p => ({ ...p, firstName: e.target.value }))} required style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Last Name</label>
              <input value={form.lastName || ''} onChange={e => setForm(p => ({ ...p, lastName: e.target.value }))} required style={inputStyle} />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Email Address</label>
              <input type="email" value={form.email || ''} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} required style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Designation</label>
              <input value={form.designation || ''} onChange={e => setForm(p => ({ ...p, designation: e.target.value }))} required style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Department</label>
              <input value={form.department || ''} disabled style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Status</label>
              <select value={form.status || 'Active'} onChange={e => setForm(p => ({ ...p, status: e.target.value as Lecturer['status'] }))} style={inputStyle}>
                <option>Active</option><option>On Leave</option><option>Retired</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
            <button type="button" className="ent-secondary-btn" onClick={() => navigate('/admin/lecturers')}>Cancel</button>
            <button type="submit" className="ent-primary-btn">Save Changes</button>
          </div>
        </form>
      </div>
    </AdminLayout>
  );
};
