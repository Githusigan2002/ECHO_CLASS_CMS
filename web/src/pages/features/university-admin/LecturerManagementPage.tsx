import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminLayout } from '../../../layouts/AdminLayout';
import { DataTable, type ColumnDef } from '../../../components/ui/DataTable';
import { Badge } from '../../../components/ui/Badge';
import { SlideOver } from '../../../components/ui/SlideOver';
import { Modal } from '../../../components/ui/Modal';
import { lecturerService, type Lecturer } from '../../../services/lecturerService';
import { IconPlus, IconTrash } from '../../../components/common/Icons';

export const LecturerManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const [lecturers, setLecturers]   = useState<Lecturer[]>([]);
  const [isLoading, setIsLoading]   = useState(true);
  const [selectedLec, setSelectedLec] = useState<Lecturer | null>(null);
  const [showAddModal, setShowAddModal]       = useState(false);
  const [showInspectDrawer, setShowInspectDrawer] = useState(false);

  const [formData, setFormData] = useState({
    lecturerId: '',
    name: '',
    email: '',
    department: 'Department of Software Engineering',
    designation: 'Senior Lecturer',
    status: 'Active' as 'Active' | 'On Leave' | 'Retired',
    phone: '',
  });

  const refreshLecturers = async () => {
    setIsLoading(true);
    try {
      setLecturers(await lecturerService.getLecturers());
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    lecturerService.getLecturers().then(rows => { if (active) setLecturers(rows); })
      .catch(() => { /* Preserve the initial directory when the request fails. */ })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const handleCreateLecturer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email) return;

    const parts = formData.name.split(' ');
    const firstName = parts[0] || 'Dr.';
    const lastName = parts.slice(1).join(' ') || 'Faculty';

    await lecturerService.addLecturer({
      lecturerId: formData.lecturerId || `LEC-2026-${Math.floor(100 + Math.random() * 900)}`,
      firstName,
      lastName,
      name: formData.name,
      email: formData.email,
      department: formData.department,
      designation: formData.designation,
      qualifications: 'Ph.D. in Computer Science',
      office: 'Room 408, Tech Block A',
      joiningDate: new Date().toISOString().split('T')[0],
      status: formData.status,
      phone: formData.phone || '+94 71 987 6543',
    });

    setShowAddModal(false);
    await refreshLecturers();
  };

  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(`Delete faculty member "${name}"?`)) {
      await lecturerService.deleteLecturer(id);
      await refreshLecturers();
    }
  };

  const handleBulkDelete = async (selectedIds: string[]) => {
    if (window.confirm(`Delete ${selectedIds.length} selected faculty members?`)) {
      await Promise.all(selectedIds.map(id => lecturerService.deleteLecturer(id)));
      await refreshLecturers();
    }
  };

  const columns: ColumnDef<Lecturer>[] = [
    {
      key: 'name',
      header: 'Faculty Member',
      sortable: true,
      render: (l) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 36, height: 36, borderRadius: '50%',
            background: '#374151', color: '#FFFFFF',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 800, fontSize: '0.78rem', boxShadow: '0 2px 8px rgba(91,78,245,0.25)',
          }}>
            {l.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#334155' }}>{l.name}</div>
            <div style={{ fontSize: '0.72rem', color: '#334155' }}>{l.lecturerId} · {l.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'designation',
      header: 'Designation & Department',
      sortable: true,
      render: (l) => (
        <div>
          <div style={{ fontWeight: 600, fontSize: '0.83rem' }}>{l.designation || 'Senior Lecturer'}</div>
          <div style={{ fontSize: '0.72rem', color: '#334155' }}>{l.department || 'Department of Software Engineering'}</div>
        </div>
      ),
    },
    {
      key: 'rating',
      header: 'Faculty Rating',
      sortable: true,
      render: () => (
        <div style={{ fontWeight: 800, color: '#334155', fontSize: '0.88rem' }}>
          4.85 / 5.0
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (l) => (
        <Badge variant={l.status === 'Active' ? 'success' : l.status === 'On Leave' ? 'warning' : 'neutral'}>
          {l.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (l) => (
        <div style={{ display: 'flex', gap: 6 }} onClick={e => e.stopPropagation()}>
          <button
            onClick={() => navigate(`/admin/lecturers/${l.id}`)}
            style={{ padding: '5px 12px', background: '#eeedfe', color: '#334155', border: 'none', borderRadius: 8, fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}
          >
            Full Profile →
          </button>
          <button
            onClick={() => { setSelectedLec(l); setShowInspectDrawer(true); }}
            style={{ padding: '5px 10px', background: '#f8fafc', border: '1px solid #eef0f6', borderRadius: 8, fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', color: '#334155' }}
          >
            Quick View
          </button>
          <button
            onClick={() => handleDelete(l.id, l.name)}
            style={{ padding: '5px 8px', background: '#ffeef2', color: '#334155', border: 'none', borderRadius: 8, cursor: 'pointer' }}
            title="Delete Lecturer"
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
    <AdminLayout title="Faculty Roster">
      <div style={{ padding: '24px 28px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: '0.75rem', color: '#334155', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>
              University Admin Console
            </div>
            <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.4rem', color: '#334155' }}>
              Academic Faculty Roster
            </div>
            <div style={{ fontSize: '0.83rem', color: '#334155', marginTop: 2 }}>
              Manage professor appointments, designations, departments, and assigned class sections
            </div>
          </div>
          <button
            onClick={() => {
              setFormData({
                lecturerId: `LEC-2026-${Math.floor(100 + Math.random() * 900)}`,
                name: '', email: '', department: 'Department of Software Engineering', designation: 'Senior Lecturer', status: 'Active', phone: '',
              });
              navigate('/admin/lecturers/add');
            }}
            style={{
              padding: '9px 20px', background: '#1E3A5F', color: '#FFFFFF',
              border: 'none', borderRadius: 24, fontSize: '0.83rem', fontWeight: 700,
              cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
              boxShadow: '0 4px 14px rgba(91,78,245,0.35)', fontFamily: 'inherit',
            }}
          >
            <IconPlus size={15} /> Add Faculty Member
          </button>
        </div>

        {/* Data Table */}
        <DataTable
          columns={columns}
          data={lecturers}
          keyExtractor={l => l.id}
          title="Faculty Appointments & Academic Staff"
          subtitle="Showing all active, on-leave, and visiting faculty members"
          searchPlaceholder="Search faculty name, ID, email..."
          isLoading={isLoading}
          onRowClick={l => navigate(`/admin/lecturers/${l.id}`)}
          emptyTitle="No Faculty Members Found"
          emptyDescription="There are no academic staff members matching your query."
          emptyActionLabel="Add First Faculty Member"
          onEmptyAction={() => navigate('/admin/lecturers/add')}
          bulkActions={[
            { label: 'Bulk Delete Selected', action: handleBulkDelete, variant: 'danger' },
          ]}
        />
      </div>

      {/* Add Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add Academic Faculty Member"
        subtitle="Register new professor or lecturer into university faculty directory"
      >
        <form onSubmit={handleCreateLecturer}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: 6 }}>Full Name</label>
              <input value={formData.name} onChange={e => setFormData(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Dr. Alan Turing" required style={inputStyle} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: 6 }}>Lecturer ID</label>
                <input value={formData.lecturerId} onChange={e => setFormData(p => ({ ...p, lecturerId: e.target.value }))} required style={inputStyle} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: 6 }}>Official Email</label>
                <input type="email" value={formData.email} onChange={e => setFormData(p => ({ ...p, email: e.target.value }))} placeholder="dr.smith@echoclass.edu" required style={inputStyle} />
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: 6 }}>Designation</label>
                <select value={formData.designation} onChange={e => setFormData(p => ({ ...p, designation: e.target.value }))} style={inputStyle}>
                  <option value="Senior Professor">Senior Professor</option>
                  <option value="Senior Lecturer">Senior Lecturer</option>
                  <option value="Lecturer">Lecturer</option>
                  <option value="Assistant Lecturer">Assistant Lecturer</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: 6 }}>Department</label>
                <select value={formData.department} onChange={e => setFormData(p => ({ ...p, department: e.target.value }))} style={inputStyle}>
                  <option value="Department of Software Engineering">Software Engineering</option>
                  <option value="Department of Computer Science">Computer Science</option>
                  <option value="Department of Data Science">Data Science</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
              <button type="button" className="ent-secondary-btn" style={{ flex: 1, border: '1px solid #eef0f6', background: '#f8fafc' }} onClick={() => setShowAddModal(false)}>Cancel</button>
              <button type="submit" className="ent-primary-btn" style={{ flex: 2 }}>Create Faculty Appointment</button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Quick View SlideOver */}
      {selectedLec && (
        <SlideOver
          isOpen={showInspectDrawer}
          onClose={() => setShowInspectDrawer(false)}
          title={selectedLec.name}
          subtitle={`Faculty ID: ${selectedLec.lecturerId}`}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: 18, background: '#f8fafc', borderRadius: 14 }}>
              <div style={{ width: 52, height: 52, borderRadius: '50%', background: '#374151', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.2rem' }}>
                {selectedLec.name.substring(0, 2).toUpperCase()}
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#334155' }}>{selectedLec.name}</div>
                <div style={{ fontSize: '0.8rem', color: '#334155' }}>{selectedLec.email}</div>
                <Badge variant="success" size="sm" style={{ marginTop: 4 }}>{selectedLec.status}</Badge>
              </div>
            </div>

            <button
              onClick={() => {
                setShowInspectDrawer(false);
                navigate(`/admin/lecturers/${selectedLec.id}`);
              }}
              style={{
                width: '100%', padding: '10px 0', background: '#1E3A5F', color: '#FFFFFF',
                border: 'none', borderRadius: 12, fontSize: '0.83rem', fontWeight: 700, cursor: 'pointer',
              }}
            >
              Open Full Faculty Profile →
            </button>
          </div>
        </SlideOver>
      )}
    </AdminLayout>
  );
};
