import React, { useState, useMemo } from 'react';
import { StudentLayout } from '../../../layouts/StudentLayout';
import { studentPortalDataService, type Assignment } from '../../../services/studentPortalDataService';
import { IconFileText, IconSearch } from '../../../components/common/Icons';

export const StudentAssignmentsPage: React.FC = () => {
  const [assignments, setAssignments] = useState<Assignment[]>(() => studentPortalDataService.getAssignments());
  const [search, setSearch]             = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  
  // Submission Modal State
  const [activeAssignment, setActiveAssignment] = useState<Assignment | null>(null);
  const [uploadFileName, setUploadFileName]     = useState('');
  const [submitSuccess, setSubmitSuccess]       = useState(false);

  const filtered = useMemo(() => {
    return assignments.filter(a => {
      const matchSearch =
        a.title.toLowerCase().includes(search.toLowerCase()) ||
        a.subjectCode.toLowerCase().includes(search.toLowerCase()) ||
        a.subjectName.toLowerCase().includes(search.toLowerCase());
      const matchStatus = statusFilter === 'All' || a.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [assignments, search, statusFilter]);

  const handleSubmitFile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAssignment || !uploadFileName) return;

    const updated = studentPortalDataService.submitAssignment(activeAssignment.id, uploadFileName);
    if (updated) setAssignments(studentPortalDataService.getAssignments());
    setSubmitSuccess(true);
    setTimeout(() => {
      setSubmitSuccess(false);
      setActiveAssignment(null);
      setUploadFileName('');
    }, 1500);
  };

  return (
    <StudentLayout title="My Coursework Assignments">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Student Portal</span><span className="ent-breadcrumb-sep">›</span>
              <span>Assignments</span>
            </div>
            <div className="ent-page-title">Coursework & Submissions</div>
            <div className="ent-page-subtitle">View assigned coursework, submission deadlines, instructions, and upload completed files</div>
          </div>
        </div>

        {/* Table Wrapper */}
        <div className="ent-table-wrapper">
          <div className="ent-toolbar">
            <div className="ent-toolbar-left">
              <div className="ent-search">
                <IconSearch size={15} />
                <input placeholder="Search title, subject, lecturer..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="ent-filter-btn">
                <option value="All">All Statuses</option>
                <option value="Pending">Pending Submission</option>
                <option value="Submitted">Submitted</option>
                <option value="Graded">Graded</option>
              </select>
            </div>
            <div className="ent-toolbar-right">
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{filtered.length} assignments</span>
            </div>
          </div>

          <table className="ent-table">
            <thead>
              <tr>
                <th>Assignment Title</th>
                <th>Subject</th>
                <th>Lecturer</th>
                <th>Due Date</th>
                <th>Status</th>
                <th>Marks</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(asg => (
                <tr key={asg.id}>
                  <td>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{asg.title}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>{asg.instructions.slice(0, 60)}...</div>
                  </td>
                  <td><span className="ent-badge ent-badge-info">{asg.subjectCode}</span></td>
                  <td style={{ fontSize: '0.83rem', fontWeight: 600 }}>{asg.lecturerName}</td>
                  <td style={{ fontSize: '0.83rem', fontWeight: 700, color: '#334155' }}>{asg.dueDate}</td>
                  <td>
                    <span className={`ent-badge ${asg.status === 'Graded' ? 'ent-badge-active' : asg.status === 'Submitted' ? 'ent-badge-info' : 'ent-badge-inactive'}`}>
                      {asg.status}
                    </span>
                  </td>
                  <td style={{ fontWeight: 800, fontSize: '0.85rem' }}>
                    {asg.obtainedMarks !== undefined ? `${asg.obtainedMarks} / ${asg.totalMarks}` : `— / ${asg.totalMarks}`}
                  </td>
                  <td>
                    {asg.status === 'Pending' && (
                      <button className="ent-primary-btn" onClick={() => setActiveAssignment(asg)} style={{ fontSize: '0.75rem', padding: '4px 10px', background: '#2563eb' }}>
                        Submit File
                      </button>
                    )}
                    {asg.status === 'Submitted' && (
                      <button className="ent-secondary-btn" onClick={() => setActiveAssignment(asg)} style={{ fontSize: '0.75rem', padding: '4px 10px' }}>
                        Replace File
                      </button>
                    )}
                    {asg.status === 'Graded' && (
                      <button className="ent-secondary-btn" onClick={() => setActiveAssignment(asg)} style={{ fontSize: '0.75rem', padding: '4px 10px' }}>
                        View Feedback
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="ent-empty">
                      <div className="ent-empty-icon"><IconFileText size={28} /></div>
                      <div className="ent-empty-title">No assignments found</div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Submission / Detail Modal */}
      {activeAssignment && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 28, width: 520, maxWidth: '90vw', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ fontFamily: 'Outfit', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
                {activeAssignment.title}
              </div>
              <button onClick={() => setActiveAssignment(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)' }}></button>
            </div>

            <div style={{ background: 'var(--bg-element)', padding: 14, borderRadius: 8, marginBottom: 20, fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
              <strong>Instructions:</strong> {activeAssignment.instructions}
              <div style={{ marginTop: 8, fontWeight: 700, color: '#334155' }}>Deadline: {activeAssignment.dueDate} · Total Marks: {activeAssignment.totalMarks}</div>
            </div>

            {activeAssignment.status === 'Graded' ? (
              <div style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid #16a34a', padding: 16, borderRadius: 10 }}>
                <div style={{ fontWeight: 800, color: '#334155', fontSize: '1.1rem' }}>Score Obtained: {activeAssignment.obtainedMarks} / {activeAssignment.totalMarks}</div>
                <div style={{ fontSize: '0.83rem', marginTop: 8 }}><strong>Lecturer Feedback:</strong> {activeAssignment.feedback}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 8 }}>Submitted File: {activeAssignment.submittedFile} ({activeAssignment.submittedAt})</div>
              </div>
            ) : (
              <form onSubmit={handleSubmitFile}>
                {submitSuccess && (
                  <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid #16a34a', color: '#334155', padding: '8px 12px', borderRadius: 8, marginBottom: 14, fontSize: '0.83rem', fontWeight: 600 }}>
                    Assignment submitted successfully!
                  </div>
                )}
                {activeAssignment.submittedFile && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 12 }}>
                    Currently Submitted: <strong>{activeAssignment.submittedFile}</strong> (Submitted on {activeAssignment.submittedAt})
                  </div>
                )}
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Upload Completed File / Submission Archive</label>
                  <input
                    type="text"
                    value={uploadFileName}
                    onChange={e => setUploadFileName(e.target.value)}
                    placeholder="e.g. alex_rivera_assignment1_final.pdf"
                    required
                    style={{ width: '100%', padding: '10px 14px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)', outline: 'none', fontFamily: 'inherit', fontSize: '0.875rem' }}
                  />
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" className="ent-secondary-btn" style={{ flex: 1 }} onClick={() => setActiveAssignment(null)}>Cancel</button>
                  <button type="submit" className="ent-primary-btn" style={{ flex: 2, background: '#2563eb' }}>
                    {activeAssignment.status === 'Submitted' ? 'Replace Submission' : 'Submit Assignment'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </StudentLayout>
  );
};
