import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { DataTable, type ColumnDef } from '../../../components/ui/DataTable';
import { Badge } from '../../../components/ui/Badge';
import { SlideOver } from '../../../components/ui/SlideOver';
import { Modal } from '../../../components/ui/Modal';
import { studentService, type Student } from '../../../services/studentService';
import { IconPlus, IconTrash } from '../../../components/common/Icons';

export const StudentManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const [students, setStudents]       = useState<Student[]>([]);
  const [isLoading, setIsLoading]     = useState(true);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [showAddModal, setShowAddModal]       = useState(false);
  const [showInspectDrawer, setShowInspectDrawer] = useState(false);

  const [formData, setFormData] = useState({
    studentId: '',
    name: '',
    email: '',
    department: 'Software Engineering',
    year: 'Year 3',
    status: 'Active' as 'Active' | 'Inactive' | 'Graduated',
    gpa: 3.8,
    phone: '',
  });

  const refreshStudents = async () => {
    setIsLoading(true);
    try {
      setStudents(await studentService.getStudents());
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    studentService.getStudents().then(rows => { if (active) setStudents(rows); })
      .catch(() => { /* Preserve the initial directory when the request fails. */ })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email) return;

    const parts = formData.name.split(' ');
    const firstName = parts[0] || 'Student';
    const lastName = parts.slice(1).join(' ') || 'User';

    await studentService.addStudent({
      studentId: formData.studentId || `ST-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      registrationNo: formData.studentId || `REG-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      firstName,
      lastName,
      name: formData.name,
      email: formData.email,
      department: formData.department,
      year: formData.year,
      semester: 'Semester 1',
      status: formData.status,
      gpa: Number(formData.gpa) || 3.8,
      phone: formData.phone || '+94 77 123 4567',
    });

    setShowAddModal(false);
    await refreshStudents();
  };

  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to delete student "${name}"?`)) {
      await studentService.deleteStudent(id);
      await refreshStudents();
    }
  };

  const handleBulkDelete = async (selectedIds: string[]) => {
    if (window.confirm(`Are you sure you want to delete ${selectedIds.length} selected students?`)) {
      await Promise.all(selectedIds.map(id => studentService.deleteStudent(id)));
      await refreshStudents();
    }
  };

  const columns: ColumnDef<Student>[] = [
    {
      key: 'name',
      header: 'Student Name & ID',
      sortable: true,
      render: (s) => {
        // Guard against undefined/null name — mapStudent may produce 'Unknown Student' but older
        // cached data or edge-cases could still result in an empty string.
        const displayName = s.name || 'Unknown Student';
        const initials = displayName.split(' ').map(n => n[0] ?? '').join('').substring(0, 2).toUpperCase() || '??';
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 36, height: 36, borderRadius: '50%',
              background: '#374151', color: '#FFFFFF',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 800, fontSize: '0.78rem', boxShadow: '0 2px 8px rgba(91,78,245,0.25)',
            }}>
              {initials}
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#334155' }}>{displayName}</div>
              <div style={{ fontSize: '0.72rem', color: '#334155' }}>{s.studentId} · {s.email}</div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'department',
      header: 'Department & Batch',
      sortable: true,
      render: (s) => (
        <div>
          <div style={{ fontWeight: 600, fontSize: '0.83rem' }}>{s.department || 'Software Engineering'}</div>
          <div style={{ fontSize: '0.72rem', color: '#334155' }}>{s.year || 'Year 3'}</div>
        </div>
      ),
    },
    {
      key: 'gpa',
      header: 'GPA Score',
      sortable: true,
      render: (s) => (
        <div style={{ fontWeight: 800, color: '#334155', fontSize: '0.9rem' }}>
          {s.gpa !== undefined ? s.gpa.toFixed(2) : '3.80'} / 4.0
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (s) => (
        <Badge variant={s.status === 'Active' ? 'success' : s.status === 'Graduated' ? 'purple' : 'warning'}>
          {s.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (s) => (
        <div style={{ display: 'flex', gap: 6 }} onClick={e => e.stopPropagation()}>
          <button
            onClick={() => navigate(`/admin/students/${s.id}`)}
            style={{ padding: '5px 12px', background: '#eeedfe', color: '#334155', border: 'none', borderRadius: 8, fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}
          >
            Full Profile →
          </button>
          <button
            onClick={() => { setSelectedStudent(s); setShowInspectDrawer(true); }}
            style={{ padding: '5px 10px', background: '#f8fafc', border: '1px solid #eef0f6', borderRadius: 8, fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', color: '#334155' }}
          >
            Quick View
          </button>
          <button
            onClick={() => handleDelete(s.id, s.name)}
            style={{ padding: '5px 8px', background: '#ffeef2', color: '#334155', border: 'none', borderRadius: 8, cursor: 'pointer' }}
            title="Delete Student"
          >
            <IconTrash size={13} />
          </button>
        </div>
      ),
    },
  ];

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '9px 14px', border: '1px solid #eef0f6',
    borderRadius: 10, background: '#f8fafc', color: '#334155',
    fontSize: '0.85rem', outline: 'none', fontFamily: 'inherit',
  };

  return (
    <AdminLayout title="Student Directory">
      <div style={{ padding: '24px 28px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: '0.75rem', color: '#334155', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>
              University Admin Console
            </div>
            <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.4rem', color: '#334155' }}>
              Enrolled Student Directory
            </div>
            <div style={{ fontSize: '0.83rem', color: '#334155', marginTop: 2 }}>
              Inspect student rosters, GPA standings, academic records, and profiles
            </div>
          </div>
          <button
            onClick={() => {
              setFormData({
                studentId: `ST-2026-${Math.floor(1000 + Math.random() * 9000)}`,
                name: '', email: '', department: 'Software Engineering', year: 'Year 3', status: 'Active', gpa: 3.8, phone: '',
              });
              navigate('/admin/students/add');
            }}
            style={{
              padding: '9px 20px', background: '#1E3A5F', color: '#FFFFFF',
              border: 'none', borderRadius: 24, fontSize: '0.83rem', fontWeight: 700,
              cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
              boxShadow: '0 4px 14px rgba(91,78,245,0.35)', fontFamily: 'inherit',
            }}
          >
            <IconPlus size={15} /> Add New Student
          </button>
        </div>

        {/* Data Table */}
        <DataTable
          columns={columns}
          data={students}
          keyExtractor={s => s.id}
          title="Student Roster & Registrations"
          subtitle="Showing all active, inactive, and graduated student accounts"
          searchPlaceholder="Search student name, ID, email..."
          isLoading={isLoading}
          onRowClick={s => navigate(`/admin/students/${s.id}`)}
          emptyTitle="No Students Found"
          emptyDescription="There are no students enrolled matching your search criteria."
          emptyActionLabel="Register First Student"
          onEmptyAction={() => navigate('/admin/students/add')}
          bulkActions={[
            { label: 'Bulk Delete Selected', action: handleBulkDelete, variant: 'danger' },
          ]}
        />
      </div>

      {/* Add Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Register New Student"
        subtitle="Fill in student details to enroll them into university database"
      >
        <form onSubmit={handleCreateStudent}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: 6 }}>Full Name</label>
              <input value={formData.name} onChange={e => setFormData(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Alex Rivera" required style={inputStyle} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: 6 }}>Student ID</label>
                <input value={formData.studentId} onChange={e => setFormData(p => ({ ...p, studentId: e.target.value }))} required style={inputStyle} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: 6 }}>Email Address</label>
                <input type="email" value={formData.email} onChange={e => setFormData(p => ({ ...p, email: e.target.value }))} placeholder="student@echoclass.edu" required style={inputStyle} />
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: 6 }}>Department</label>
                <select value={formData.department} onChange={e => setFormData(p => ({ ...p, department: e.target.value }))} style={inputStyle}>
                  <option value="Software Engineering">Software Engineering</option>
                  <option value="Computer Science">Computer Science</option>
                  <option value="Data Science">Data Science</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: 6 }}>Year Cohort</label>
                <select value={formData.year} onChange={e => setFormData(p => ({ ...p, year: e.target.value }))} style={inputStyle}>
                  <option value="Year 1">Year 1</option>
                  <option value="Year 2">Year 2</option>
                  <option value="Year 3">Year 3</option>
                  <option value="Year 4">Year 4</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
              <button type="button" className="ent-secondary-btn" style={{ flex: 1, border: '1px solid #eef0f6', background: '#f8fafc' }} onClick={() => setShowAddModal(false)}>Cancel</button>
              <button type="submit" className="ent-primary-btn" style={{ flex: 2 }}>Register Student</button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Quick View SlideOver */}
      {selectedStudent && (
        <SlideOver
          isOpen={showInspectDrawer}
          onClose={() => setShowInspectDrawer(false)}
          title={selectedStudent.name}
          subtitle={`Registration ID: ${selectedStudent.studentId}`}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: 18, background: '#f8fafc', borderRadius: 14 }}>
              <div style={{ width: 52, height: 52, borderRadius: '50%', background: '#374151', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.2rem' }}>
                {selectedStudent.name.substring(0, 2).toUpperCase()}
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#334155' }}>{selectedStudent.name}</div>
                <div style={{ fontSize: '0.8rem', color: '#334155' }}>{selectedStudent.email}</div>
                <Badge variant="success" size="sm" style={{ marginTop: 4 }}>{selectedStudent.status}</Badge>
              </div>
            </div>

            <div style={{ background: '#ffffff', border: '1px solid #eef0f6', borderRadius: 14, padding: 18 }}>
              <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#334155', marginBottom: 12 }}>Academic Summary</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.83rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#334155' }}>Department:</span>
                  <span style={{ fontWeight: 700 }}>{selectedStudent.department || 'Software Engineering'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#334155' }}>GPA Score:</span>
                  <span style={{ fontWeight: 800, color: '#334155' }}>{selectedStudent.gpa?.toFixed(2) || '3.80'} / 4.0</span>
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                setShowInspectDrawer(false);
                navigate(`/admin/students/${selectedStudent.id}`);
              }}
              style={{
                width: '100%', padding: '10px 0', background: '#1E3A5F', color: '#FFFFFF',
                border: 'none', borderRadius: 12, fontSize: '0.83rem', fontWeight: 700, cursor: 'pointer',
              }}
            >
              Open Full Academic Profile →
            </button>
          </div>
        </SlideOver>
      )}
    </AdminLayout>
  );
};
