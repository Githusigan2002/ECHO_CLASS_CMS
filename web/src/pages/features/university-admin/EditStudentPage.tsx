import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { studentService, type Student } from '../../../services/studentService';

export const EditStudentPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [student, setStudent] = useState<Student | null>(null);
  const [form, setForm] = useState<Partial<Student>>({});

  useEffect(() => {
    if (id) {
      void studentService.getStudentById(id).then((found) => {
        setStudent(found);
        setForm(found);
      });
    }
  }, [id]);

  if (!student) {
    return (
      <AdminLayout title="Edit Student">
        <div className="ent-page">
          <div className="ent-empty">
            <div className="ent-empty-title">Student not found</div>
            <button className="ent-primary-btn" onClick={() => navigate('/admin/students')}>Back to Students</button>
          </div>
        </div>
      </AdminLayout>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;

    const { id: ignoredId, name: ignoredName, gpa: ignoredGpa, department: ignoredDepartment, semester: ignoredSemester, year: ignoredYear, createdAt: ignoredCreatedAt, ...payload } = form;
    void ignoredId; void ignoredName; void ignoredGpa; void ignoredDepartment; void ignoredSemester; void ignoredYear; void ignoredCreatedAt;
    await studentService.updateStudent(id, { ...payload, status: String(form.status || 'Active').toLowerCase() });

    navigate('/admin/students');
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 14px', border: '1px solid var(--border)',
    borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)',
    fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit',
  };

  return (
    <AdminLayout title="Edit Student">
      <div className="ent-page">
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>People</span><span className="ent-breadcrumb-sep">›</span>
              <span>Students</span><span className="ent-breadcrumb-sep">›</span>
              <span>Edit</span>
            </div>
            <div className="ent-page-title">Edit Student Profile</div>
            <div className="ent-page-subtitle">Update record for {student.name}</div>
          </div>
          <button className="ent-secondary-btn" onClick={() => navigate('/admin/students')}>
            ← Back to Students
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 28, maxWidth: 720 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>First Name</label>
              <input value={form.firstName || ''} onChange={e => setForm(p => ({ ...p, firstName: e.target.value }))} required style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Last Name</label>
              <input value={form.lastName || ''} onChange={e => setForm(p => ({ ...p, lastName: e.target.value }))} required style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Student ID</label>
              <input value={form.studentId || ''} onChange={e => setForm(p => ({ ...p, studentId: e.target.value }))} required style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Registration No.</label>
              <input value={form.registrationNo || ''} onChange={e => setForm(p => ({ ...p, registrationNo: e.target.value }))} required style={inputStyle} />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Email Address</label>
              <input type="email" value={form.email || ''} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} required style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Phone Number</label>
              <input value={form.phone || ''} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Status</label>
              <select value={form.status || 'Active'} onChange={e => setForm(p => ({ ...p, status: e.target.value as Student['status'] }))} style={inputStyle}>
                <option value="Active">Active</option><option value="Inactive">Inactive</option><option value="Graduated">Graduated</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
            <button type="button" className="ent-secondary-btn" onClick={() => navigate('/admin/students')}>Cancel</button>
            <button type="submit" className="ent-primary-btn">Save Changes</button>
          </div>
        </form>
      </div>
    </AdminLayout>
  );
};
