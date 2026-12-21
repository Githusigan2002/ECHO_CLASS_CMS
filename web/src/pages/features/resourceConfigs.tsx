import {
  IconUniversity, IconAnnouncement, IconFaculty, IconDepartment,
  IconCourse, IconClass, IconTimetable, IconAssignment,
  IconHarassment, IconAttendance, IconPractical, IconResource,
  IconGrade, IconFeedback, IconNotification, IconStudent, IconSubject, IconCheck
} from '../../components/common/Icons';
import React from 'react';

export type FieldType =
  | 'text'
  | 'number'
  | 'email'
  | 'select'
  | 'relation'
  | 'textarea'
  | 'date'
  | 'time'
  | 'datetime'
  | 'switch'
  | 'url';

export interface SelectOption {
  value: string | number | boolean;
  label: string;
}

export interface FieldConfig {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  defaultValue?: unknown;
  options?: SelectOption[];
  relationResource?: string; // e.g. 'faculties', 'departments', 'programmes', 'batches', 'classes', 'subjects', 'lecturers', 'students', 'universities'
  relationLabelKey?: string; // defaults to 'name' or 'title'
  fullWidth?: boolean;
  helpText?: string;
  min?: number;
  max?: number;
  step?: number;
}

export interface ColumnConfig {
  key: string;
  header: string;
  render?: (value: unknown, record: Record<string, unknown>, relationLookups?: Record<string, Record<string, string>>) => React.ReactNode;
  sortable?: boolean;
  width?: string | number;
}

export interface ResourceConfig {
  title: string;
  singularTitle: string;
  subtitle: string;
  icon: React.ReactNode;
  themecolor: string;
  primaryKey?: string;
  fields: FieldConfig[];
  columns: ColumnConfig[];
  stats?: Array<{
    label: string;
    calculate: (items: Record<string, unknown>[]) => number | string;
    icon: React.ReactNode;
    color: string;
    bg: string;
  }>;
}

// Utility to format date nicely
export function formatDate(val: unknown): string {
  if (!val) return '—';
  try {
    const d = new Date(String(val));
    if (isNaN(d.getTime())) return String(val);
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return String(val);
  }
}

export function formatDateTime(val: unknown): string {
  if (!val) return '—';
  try {
    const d = new Date(String(val));
    if (isNaN(d.getTime())) return String(val);
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(val);
  }
}

export function renderBadge(text: string, variant: 'active' | 'inactive' | 'danger' | 'info' | 'secondary' = 'secondary') {
  return (
    <span className={`ent-badge ent-badge-${variant}`}>
      <span className="ent-badge-dot" style={{ background: 'currentColor' }} />
      {text}
    </span>
  );
}

export function renderStatus(status: unknown) {
  const s = String(status || '').toLowerCase();
  if (['active', 'published', 'present', 'graded', 'resolved', 'true', 'yes'].includes(s)) {
    return renderBadge(String(status || 'Active'), 'active');
  }
  if (['inactive', 'draft', 'submitted', 'under_review', 'investigating', 'on_leave', 'pending'].includes(s)) {
    return renderBadge(String(status || 'Pending'), 'info');
  }
  if (['late', 'excused', 'resubmission_required', 'warning'].includes(s)) {
    return renderBadge(String(status || 'Late'), 'inactive');
  }
  if (['absent', 'archived', 'danger', 'dismissed', 'retired', 'high', 'urgent', 'failed'].includes(s)) {
    return renderBadge(String(status || 'Danger'), 'danger');
  }
  return renderBadge(String(status || '—'), 'secondary');
}

export function renderCode(code: unknown) {
  if (!code) return '—';
  return (
    <span style={{
      fontFamily: 'monospace',
      fontWeight: 700,
      fontSize: '0.78rem',
      padding: '3px 8px',
      borderRadius: 6,
      background: '#F3F4F6',
      color: '#1F2937',
      letterSpacing: '0.04em',
      border: '1px solid #E5E7EB',
    }}>
      {String(code)}
    </span>
  );
}

export function renderRelation(
  value: unknown,
  record: Record<string, unknown>,
  fieldKey: string,
  relationResource?: string,
  relationLookups?: Record<string, Record<string, string>>
) {
  if (value && typeof value === 'object') {
    const rec = value as Record<string, unknown>;
    const label = rec.name || rec.title || rec.code || rec.email || rec.subject || rec.firstName || rec._id;
    return <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{String(label || '—')}</span>;
  }
  const id = String(value || '');
  if (!id) return <span style={{ color: 'var(--text-muted)' }}>—</span>;

  if (relationResource && relationLookups && relationLookups[relationResource] && relationLookups[relationResource][id]) {
    return <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{relationLookups[relationResource][id]}</span>;
  }
  // If no friendly lookup, truncate raw id
  return <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{id.length > 8 ? `${id.slice(0, 8)}…` : id}</span>;
}

export const RESOURCE_CONFIGS: Record<string, ResourceConfig> = {
  universities: {
    title: 'Universities',
    singularTitle: 'University',
    subtitle: 'Manage registered university tenants, subscriptions, and institutional profiles',
    icon: <IconUniversity size={18} />,
    themecolor: '#334155',
    fields: [
      { name: 'name', label: 'University Name', type: 'text', required: true, fullWidth: true, placeholder: 'e.g. EchoTech University' },
      { name: 'code', label: 'Institution Code', type: 'text', required: true, placeholder: 'e.g. ETU' },
      { name: 'email', label: 'Official Email', type: 'email', required: true, placeholder: 'admin@echotech.edu' },
      { name: 'phone', label: 'Phone Number', type: 'text', placeholder: '+1 (555) 019-2834' },
      { name: 'address', label: 'Campus Address', type: 'text', fullWidth: true, placeholder: '123 University Blvd, Tech City' },
      {
        name: 'status',
        label: 'Account Status',
        type: 'select',
        defaultValue: 'active',
        options: [
          { value: 'active', label: 'Active' },
          { value: 'inactive', label: 'Inactive' },
          { value: 'suspended', label: 'Suspended' },
        ],
      },
    ],
    columns: [
      {
        key: 'name',
        header: 'University',
        render: (val, row) => (
          <div className="ent-cell-profile">
            <div className="ent-avatar" style={{ background: '#374151', borderRadius: 6, fontSize: '0.75rem' }}>
              {String(row.code || row.name || 'UN').slice(0, 3).toUpperCase()}
            </div>
            <div>
              <div className="ent-cell-name">{String(val || '—')}</div>
              <div className="ent-cell-sub">{String(row.email || '')}</div>
            </div>
          </div>
        ),
      },
      { key: 'code', header: 'Code', render: (val) => renderCode(val) },
      { key: 'phone', header: 'Contact', render: (val) => String(val || '—') },
      { key: 'status', header: 'Status', render: (val) => renderStatus(val) },
      { key: 'createdAt', header: 'Registered On', render: (val) => formatDate(val) },
    ],
    stats: [
      { label: 'Total Universities', calculate: (items) => items.length, icon: <IconUniversity size={18} />, color: '#334155', bg: '#f1f5f9' },
      { label: 'Active Tenants', calculate: (items) => items.filter((i) => i.status === 'active').length, icon: <IconCheck size={18} color="#15803D" />, color: '#334155', bg: '#f1f5f9' },
    ],
  },

  faculties: {
    title: 'Faculties',
    singularTitle: 'Faculty',
    subtitle: 'Manage academic faculties, schools, and major institutional divisions',
    icon: <IconFaculty size={18} />,
    themecolor: '#334155',
    fields: [
      { name: 'name', label: 'Faculty Name', type: 'text', required: true, fullWidth: true, placeholder: 'e.g. Faculty of Computing & Technology' },
      { name: 'code', label: 'Faculty Code', type: 'text', required: true, placeholder: 'e.g. FOC' },
      { name: 'description', label: 'Description', type: 'textarea', fullWidth: true, placeholder: 'Brief summary of the faculty academic focus...' },
    ],
    columns: [
      {
        key: 'name',
        header: 'Faculty Name',
        render: (val, row) => (
          <div className="ent-cell-profile">
            <div className="ent-avatar" style={{ background: '#374151', borderRadius: 6, fontSize: '0.75rem' }}>
              {String(row.code || row.name || 'FC').slice(0, 3).toUpperCase()}
            </div>
            <div>
              <div className="ent-cell-name">{String(val || '—')}</div>
              <div className="ent-cell-sub">{String(row.description || '')}</div>
            </div>
          </div>
        ),
      },
      { key: 'code', header: 'Code', render: (val) => renderCode(val) },
      { key: 'createdAt', header: 'Created Date', render: (val) => formatDate(val) },
    ],
    stats: [
      { label: 'Total Faculties', calculate: (items) => items.length, icon: <IconFaculty size={18} />, color: '#334155', bg: '#f1f5f9' },
    ],
  },

  departments: {
    title: 'Departments',
    singularTitle: 'Department',
    subtitle: 'Manage specialized departments, Heads of Department (HODs), and faculty affiliations',
    icon: <IconDepartment size={18} />,
    themecolor: '#334155',
    fields: [
      { name: 'name', label: 'Department Name', type: 'text', required: true, fullWidth: true, placeholder: 'e.g. Department of Software Engineering' },
      { name: 'code', label: 'Department Code', type: 'text', required: true, placeholder: 'e.g. SE' },
      {
        name: 'facultyId',
        label: 'Assigned Faculty',
        type: 'relation',
        required: true,
        relationResource: 'faculties',
        placeholder: 'Select affiliated faculty',
      },
      { name: 'hod', label: 'Head of Dept (HOD)', type: 'text', placeholder: 'e.g. Dr. Jane Doe' },
      { name: 'hodEmail', label: 'HOD Email', type: 'email', placeholder: 'hod.se@echoclass.edu' },
    ],
    columns: [
      {
        key: 'name',
        header: 'Department',
        render: (val, row) => (
          <div className="ent-cell-profile">
            <div className="ent-avatar" style={{ background: '#374151', borderRadius: 6, fontSize: '0.75rem' }}>
              {String(row.code || 'DE').slice(0, 3).toUpperCase()}
            </div>
            <div>
              <div className="ent-cell-name">{String(val || '—')}</div>
              <div className="ent-cell-sub">{String(row.hod ? `HOD: ${row.hod}` : '')}</div>
            </div>
          </div>
        ),
      },
      { key: 'code', header: 'Code', render: (val) => renderCode(val) },
      {
        key: 'facultyId',
        header: 'Faculty',
        render: (val, row, lookups) => renderRelation(val, row, 'facultyId', 'faculties', lookups),
      },
      { key: 'hodEmail', header: 'HOD Contact', render: (val) => String(val || '—') },
      { key: 'createdAt', header: 'Added On', render: (val) => formatDate(val) },
    ],
    stats: [
      { label: 'Total Departments', calculate: (items) => items.length, icon: <IconDepartment size={18} />, color: '#334155', bg: '#f1f5f9' },
    ],
  },

  programmes: {
    title: 'Programmes & Courses',
    singularTitle: 'Programme',
    subtitle: 'Manage degree programmes, academic curricula, and degree qualifications',
    icon: <IconCourse size={18} />,
    themecolor: '#334155',
    fields: [
      { name: 'name', label: 'Programme Name', type: 'text', required: true, fullWidth: true, placeholder: 'e.g. BSc (Hons) in Software Engineering' },
      { name: 'code', label: 'Programme Code', type: 'text', required: true, placeholder: 'e.g. SE-BSC' },
      {
        name: 'departmentId',
        label: 'Department',
        type: 'relation',
        required: true,
        relationResource: 'departments',
        placeholder: 'Select hosting department',
      },
      { name: 'durationYears', label: 'Duration (Years)', type: 'number', defaultValue: 4, min: 1, max: 7 },
      {
        name: 'degreeType',
        label: 'Degree Level',
        type: 'select',
        defaultValue: 'BSc',
        options: [
          { value: 'BSc', label: 'Bachelor of Science (BSc)' },
          { value: 'BA', label: 'Bachelor of Arts (BA)' },
          { value: 'BEng', label: 'Bachelor of Engineering (BEng)' },
          { value: 'MSc', label: 'Master of Science (MSc)' },
          { value: 'MBA', label: 'Master of Business Admin (MBA)' },
          { value: 'PhD', label: 'Doctor of Philosophy (PhD)' },
          { value: 'Diploma', label: 'Higher Diploma' },
        ],
      },
    ],
    columns: [
      {
        key: 'name',
        header: 'Programme',
        render: (val, row) => (
          <div className="ent-cell-profile">
            <div className="ent-avatar" style={{ background: '#374151', borderRadius: 6, fontSize: '0.75rem' }}>
              {String(row.code || 'PR').slice(0, 3).toUpperCase()}
            </div>
            <div>
              <div className="ent-cell-name">{String(val || '—')}</div>
              <div className="ent-cell-sub">{String(row.degreeType || '')} · {String(row.durationYears || 4)} Years</div>
            </div>
          </div>
        ),
      },
      { key: 'code', header: 'Code', render: (val) => renderCode(val) },
      {
        key: 'departmentId',
        header: 'Department',
        render: (val, row, lookups) => renderRelation(val, row, 'departmentId', 'departments', lookups),
      },
      { key: 'durationYears', header: 'Duration', render: (val) => `${val || 4} Years` },
      { key: 'createdAt', header: 'Created', render: (val) => formatDate(val) },
    ],
    stats: [
      { label: 'Total Programmes', calculate: (items) => items.length, icon: <IconCourse size={18} />, color: '#334155', bg: '#f1f5f9' },
    ],
  },

  batches: {
    title: 'Batches & Cohorts',
    singularTitle: 'Batch',
    subtitle: 'Manage student enrollment batches, academic intake years, and graduation cohorts',
    icon: <IconStudent size={18} />,
    themecolor: '#334155',
    fields: [
      { name: 'name', label: 'Batch Name', type: 'text', required: true, fullWidth: true, placeholder: 'e.g. 2026 Regular Batch' },
      {
        name: 'courseId',
        label: 'Programme / Course',
        type: 'relation',
        required: true,
        relationResource: 'programmes',
        placeholder: 'Select enrolled programme',
      },
      { name: 'academicYear', label: 'Academic Year', type: 'text', placeholder: 'e.g. 2025/2026' },
      {
        name: 'intake',
        label: 'Intake Term',
        type: 'select',
        defaultValue: 'Fall',
        options: [
          { value: 'Spring', label: 'Spring Intake' },
          { value: 'Summer', label: 'Summer Intake' },
          { value: 'Fall', label: 'Fall Intake' },
          { value: 'Winter', label: 'Winter Intake' },
        ],
      },
    ],
    columns: [
      { key: 'name', header: 'Batch Cohort', render: (val) => <span style={{ fontWeight: 700 }}>{String(val || '—')}</span> },
      {
        key: 'courseId',
        header: 'Programme',
        render: (val, row, lookups) => renderRelation(val, row, 'courseId', 'programmes', lookups),
      },
      { key: 'academicYear', header: 'Academic Year', render: (val) => String(val || '—') },
      { key: 'intake', header: 'Intake', render: (val) => renderBadge(String(val || 'Regular'), 'info') },
      { key: 'createdAt', header: 'Created', render: (val) => formatDate(val) },
    ],
    stats: [
      { label: 'Total Batches', calculate: (items) => items.length, icon: <IconStudent size={18} />, color: '#334155', bg: '#f1f5f9' },
    ],
  },

  classes: {
    title: 'Academic Classes',
    singularTitle: 'Class',
    subtitle: 'Manage classroom sections, student cohort divisions, and semester assignments',
    icon: <IconClass size={18} />,
    themecolor: '#334155',
    fields: [
      { name: 'name', label: 'Class / Section Name', type: 'text', required: true, fullWidth: true, placeholder: 'e.g. SE-Y3-Class A' },
      {
        name: 'batchId',
        label: 'Batch',
        type: 'relation',
        required: true,
        relationResource: 'batches',
        placeholder: 'Select parent batch',
      },
      { name: 'semester', label: 'Semester Number', type: 'number', defaultValue: 1, min: 1, max: 12 },
      { name: 'room', label: 'Default Classroom / Hall', type: 'text', placeholder: 'e.g. Hall 4B' },
    ],
    columns: [
      { key: 'name', header: 'Class Name', render: (val) => <span style={{ fontWeight: 700 }}>{String(val || '—')}</span> },
      {
        key: 'batchId',
        header: 'Batch',
        render: (val, row, lookups) => renderRelation(val, row, 'batchId', 'batches', lookups),
      },
      { key: 'semester', header: 'Semester', render: (val) => `Semester ${val || 1}` },
      { key: 'room', header: 'Classroom', render: (val) => String(val || 'TBA') },
      { key: 'createdAt', header: 'Created', render: (val) => formatDate(val) },
    ],
    stats: [
      { label: 'Total Classes', calculate: (items) => items.length, icon: <IconClass size={18} />, color: '#334155', bg: '#f1f5f9' },
    ],
  },

  subjects: {
    title: 'Subjects & Modules',
    singularTitle: 'Subject',
    subtitle: 'Manage course curriculum subjects, syllabus credit weights, and semester schedules',
    icon: <IconSubject size={18} />,
    themecolor: '#334155',
    fields: [
      { name: 'name', label: 'Subject Name', type: 'text', required: true, fullWidth: true, placeholder: 'e.g. Advanced Distributed Systems' },
      { name: 'code', label: 'Subject Code', type: 'text', required: true, placeholder: 'e.g. CS401' },
      {
        name: 'courseId',
        label: 'Programme',
        type: 'relation',
        required: true,
        relationResource: 'programmes',
        placeholder: 'Select parent programme',
      },
      { name: 'semester', label: 'Semester', type: 'number', defaultValue: 1, min: 1, max: 12 },
      { name: 'credits', label: 'Credits (Weight)', type: 'number', defaultValue: 3, min: 1, max: 20 },
      { name: 'description', label: 'Subject Summary', type: 'textarea', fullWidth: true, placeholder: 'Course syllabus objectives and outcomes...' },
    ],
    columns: [
      {
        key: 'name',
        header: 'Subject',
        render: (val, row) => (
          <div className="ent-cell-profile">
            <div className="ent-avatar" style={{ background: '#374151', borderRadius: 6, fontSize: '0.75rem' }}>
              {String(row.code || 'SB').slice(0, 3).toUpperCase()}
            </div>
            <div>
              <div className="ent-cell-name">{String(val || '—')}</div>
              <div className="ent-cell-sub">{String(row.credits || 3)} Credits · Sem {String(row.semester || 1)}</div>
            </div>
          </div>
        ),
      },
      { key: 'code', header: 'Code', render: (val) => renderCode(val) },
      {
        key: 'courseId',
        header: 'Programme',
        render: (val, row, lookups) => renderRelation(val, row, 'courseId', 'programmes', lookups),
      },
      { key: 'credits', header: 'Credits', render: (val) => `${val || 3} Credits` },
      { key: 'createdAt', header: 'Created', render: (val) => formatDate(val) },
    ],
    stats: [
      { label: 'Total Subjects', calculate: (items) => items.length, icon: <IconSubject size={18} />, color: '#334155', bg: '#f1f5f9' },
    ],
  },

  timetables: {
    title: 'Timetable Schedule',
    singularTitle: 'Timetable Entry',
    subtitle: 'Manage class schedules, lecture hall allocations, and weekly timetables',
    icon: <IconTimetable size={18} />,
    themecolor: '#334155',
    fields: [
      {
        name: 'classId',
        label: 'Class',
        type: 'relation',
        required: true,
        relationResource: 'classes',
        placeholder: 'Select class',
      },
      {
        name: 'subjectId',
        label: 'Subject',
        type: 'relation',
        required: true,
        relationResource: 'subjects',
        placeholder: 'Select subject',
      },
      {
        name: 'lecturerId',
        label: 'Lecturer',
        type: 'relation',
        required: true,
        relationResource: 'lecturers',
        placeholder: 'Select assigned lecturer',
      },
      {
        name: 'day',
        label: 'Day of Week',
        type: 'select',
        defaultValue: 'Monday',
        options: [
          { value: 'Monday', label: 'Monday' },
          { value: 'Tuesday', label: 'Tuesday' },
          { value: 'Wednesday', label: 'Wednesday' },
          { value: 'Thursday', label: 'Thursday' },
          { value: 'Friday', label: 'Friday' },
          { value: 'Saturday', label: 'Saturday' },
          { value: 'Sunday', label: 'Sunday' },
        ],
      },
      { name: 'startTime', label: 'Start Time', type: 'time', defaultValue: '09:00', required: true },
      { name: 'endTime', label: 'End Time', type: 'time', defaultValue: '11:00', required: true },
      { name: 'room', label: 'Room / Hall', type: 'text', placeholder: 'e.g. Lab 401', required: true },
    ],
    columns: [
      { key: 'day', header: 'Day', render: (val) => renderBadge(String(val || '—'), 'info') },
      {
        key: 'time',
        header: 'Time Slot',
        render: (_val, row) => (
          <span style={{ fontWeight: 600 }}>
            {String(row.startTime || '09:00')} - {String(row.endTime || '11:00')}
          </span>
        ),
      },
      {
        key: 'subjectId',
        header: 'Subject',
        render: (val, row, lookups) => renderRelation(val, row, 'subjectId', 'subjects', lookups),
      },
      {
        key: 'classId',
        header: 'Class',
        render: (val, row, lookups) => renderRelation(val, row, 'classId', 'classes', lookups),
      },
      {
        key: 'lecturerId',
        header: 'Lecturer',
        render: (val, row, lookups) => renderRelation(val, row, 'lecturerId', 'lecturers', lookups),
      },
      { key: 'room', header: 'Room', render: (val) => <span style={{ fontWeight: 600, color: '#334155' }}>{String(val || 'TBA')}</span> },
    ],
    stats: [
      { label: 'Weekly Sessions', calculate: (items) => items.length, icon: <IconTimetable size={18} />, color: '#334155', bg: '#f1f5f9' },
    ],
  },

  attendance: {
    title: 'Attendance Records',
    singularTitle: 'Attendance Entry',
    subtitle: 'Track student lecture presence, leaves, and class session participation',
    icon: <IconAttendance size={18} />,
    themecolor: '#334155',
    fields: [
      {
        name: 'studentId',
        label: 'Student',
        type: 'relation',
        required: true,
        relationResource: 'students',
        placeholder: 'Select student',
      },
      {
        name: 'subjectId',
        label: 'Subject',
        type: 'relation',
        required: true,
        relationResource: 'subjects',
        placeholder: 'Select subject',
      },
      {
        name: 'lecturerId',
        label: 'Lecturer (Optional)',
        type: 'relation',
        relationResource: 'lecturers',
        placeholder: 'Select conducting lecturer',
      },
      { name: 'date', label: 'Attendance Date', type: 'date', required: true },
      {
        name: 'status',
        label: 'Attendance Status',
        type: 'select',
        defaultValue: 'present',
        options: [
          { value: 'present', label: 'Present' },
          { value: 'absent', label: 'Absent' },
          { value: 'late', label: 'Late' },
          { value: 'excused', label: 'Excused Leave' },
        ],
      },
      { name: 'remarks', label: 'Remarks / Notes', type: 'textarea', fullWidth: true, placeholder: 'Optional remarks or excuse notes...' },
    ],
    columns: [
      {
        key: 'studentId',
        header: 'Student',
        render: (val, row, lookups) => renderRelation(val, row, 'studentId', 'students', lookups),
      },
      {
        key: 'subjectId',
        header: 'Subject',
        render: (val, row, lookups) => renderRelation(val, row, 'subjectId', 'subjects', lookups),
      },
      { key: 'date', header: 'Date', render: (val) => formatDate(val) },
      { key: 'status', header: 'Status', render: (val) => renderStatus(val) },
      { key: 'remarks', header: 'Remarks', render: (val) => String(val || '—') },
    ],
    stats: [
      { label: 'Total Records', calculate: (items) => items.length, icon: <IconAttendance size={18} />, color: '#334155', bg: '#f1f5f9' },
      { label: 'Present Count', calculate: (items) => items.filter((i) => i.status === 'present').length, icon: <IconCheck size={18} color="#15803D" />, color: '#334155', bg: '#f1f5f9' },
      { label: 'Absence Rate', calculate: (items) => items.length ? `${Math.round((items.filter((i) => i.status === 'absent').length / items.length) * 100)}%` : '0%', icon: <IconHarassment size={18} color="#B91C1C" />, color: '#334155', bg: '#f1f5f9' },
    ],
  },

  assignments: {
    title: 'Assignments',
    singularTitle: 'Assignment',
    subtitle: 'Manage coursework assignments, submission deadlines, and evaluation marks',
    icon: <IconAssignment size={18} />,
    themecolor: '#334155',
    fields: [
      { name: 'title', label: 'Assignment Title', type: 'text', required: true, fullWidth: true, placeholder: 'e.g. Coursework 1 - REST API Architecture' },
      {
        name: 'subjectId',
        label: 'Subject',
        type: 'relation',
        required: true,
        relationResource: 'subjects',
        placeholder: 'Select subject',
      },
      {
        name: 'classId',
        label: 'Assigned Class',
        type: 'relation',
        required: true,
        relationResource: 'classes',
        placeholder: 'Select target class',
      },
      { name: 'dueDate', label: 'Submission Due Date', type: 'datetime', required: true },
      { name: 'totalMarks', label: 'Total Marks', type: 'number', defaultValue: 100, min: 1, max: 500 },
      {
        name: 'status',
        label: 'Publish Status',
        type: 'select',
        defaultValue: 'published',
        options: [
          { value: 'published', label: 'Published (Active)' },
          { value: 'draft', label: 'Draft' },
          { value: 'archived', label: 'Archived' },
        ],
      },
      { name: 'description', label: 'Assignment Instructions', type: 'textarea', fullWidth: true, placeholder: 'Detailed specifications, guidelines, and submission format...' },
    ],
    columns: [
      {
        key: 'title',
        header: 'Assignment',
        render: (val, row) => (
          <div>
            <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{String(val || '—')}</div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Max Score: {String(row.totalMarks || 100)} pts</div>
          </div>
        ),
      },
      {
        key: 'subjectId',
        header: 'Subject',
        render: (val, row, lookups) => renderRelation(val, row, 'subjectId', 'subjects', lookups),
      },
      {
        key: 'classId',
        header: 'Class',
        render: (val, row, lookups) => renderRelation(val, row, 'classId', 'classes', lookups),
      },
      { key: 'dueDate', header: 'Due Date', render: (val) => formatDateTime(val) },
      { key: 'status', header: 'Status', render: (val) => renderStatus(val) },
    ],
    stats: [
      { label: 'Total Assignments', calculate: (items) => items.length, icon: <IconAssignment size={18} />, color: '#334155', bg: '#f1f5f9' },
      { label: 'Published', calculate: (items) => items.filter((i) => i.status === 'published').length, icon: <IconAssignment size={18} color="#1E3A5F" />, color: '#334155', bg: '#f1f5f9' },
    ],
  },

  practicals: {
    title: 'Practical Exercises & Labs',
    singularTitle: 'Practical Exercise',
    subtitle: 'Manage laboratory exercises, coding assessments, and practical tasks',
    icon: <IconPractical size={18} />,
    themecolor: '#334155',
    fields: [
      { name: 'title', label: 'Exercise Title', type: 'text', required: true, fullWidth: true, placeholder: 'e.g. Lab 03 - React Component State Management' },
      {
        name: 'subjectId',
        label: 'Subject',
        type: 'relation',
        required: true,
        relationResource: 'subjects',
        placeholder: 'Select subject',
      },
      {
        name: 'classId',
        label: 'Target Class',
        type: 'relation',
        required: true,
        relationResource: 'classes',
        placeholder: 'Select class',
      },
      { name: 'dueDate', label: 'Due Date', type: 'datetime' },
      { name: 'totalMarks', label: 'Total Marks', type: 'number', defaultValue: 50, min: 1, max: 200 },
      {
        name: 'status',
        label: 'Status',
        type: 'select',
        defaultValue: 'active',
        options: [
          { value: 'active', label: 'Active' },
          { value: 'completed', label: 'Completed' },
          { value: 'archived', label: 'Archived' },
        ],
      },
      { name: 'instructions', label: 'Lab Guidelines & Setup', type: 'textarea', fullWidth: true, placeholder: 'Step by step instructions for the practical session...' },
    ],
    columns: [
      {
        key: 'title',
        header: 'Practical Exercise',
        render: (val, row) => (
          <div>
            <div style={{ fontWeight: 700 }}>{String(val || '—')}</div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{String(row.totalMarks || 50)} Marks</div>
          </div>
        ),
      },
      {
        key: 'subjectId',
        header: 'Subject',
        render: (val, row, lookups) => renderRelation(val, row, 'subjectId', 'subjects', lookups),
      },
      {
        key: 'classId',
        header: 'Class',
        render: (val, row, lookups) => renderRelation(val, row, 'classId', 'classes', lookups),
      },
      { key: 'dueDate', header: 'Due Date', render: (val) => formatDateTime(val) },
      { key: 'status', header: 'Status', render: (val) => renderStatus(val) },
    ],
    stats: [
      { label: 'Total Practicals', calculate: (items) => items.length, icon: <IconPractical size={18} />, color: '#334155', bg: '#f1f5f9' },
    ],
  },

  grades: {
    title: 'Grades & Academic Standing',
    singularTitle: 'Grade Record',
    subtitle: 'Manage official module grades, marks allocations, and academic reports',
    icon: <IconGrade size={18} />,
    themecolor: '#334155',
    fields: [
      {
        name: 'studentId',
        label: 'Student',
        type: 'relation',
        required: true,
        relationResource: 'students',
        placeholder: 'Select student',
      },
      {
        name: 'subjectId',
        label: 'Subject',
        type: 'relation',
        required: true,
        relationResource: 'subjects',
        placeholder: 'Select subject',
      },
      { name: 'marks', label: 'Overall Score (0-100)', type: 'number', required: true, min: 0, max: 100, defaultValue: 85 },
      {
        name: 'grade',
        label: 'Letter Grade',
        type: 'select',
        defaultValue: 'A',
        options: [
          { value: 'A+', label: 'A+ (Distinction)' },
          { value: 'A', label: 'A (Excellent)' },
          { value: 'A-', label: 'A- (Very Good)' },
          { value: 'B+', label: 'B+ (Good)' },
          { value: 'B', label: 'B (Credit)' },
          { value: 'B-', label: 'B- (Above Average)' },
          { value: 'C+', label: 'C+ (Satisfactory)' },
          { value: 'C', label: 'C (Pass)' },
          { value: 'F', label: 'F (Fail)' },
        ],
      },
      {
        name: 'status',
        label: 'Status',
        type: 'select',
        defaultValue: 'published',
        options: [
          { value: 'published', label: 'Published' },
          { value: 'draft', label: 'Draft' },
        ],
      },
      { name: 'feedback', label: 'Lecturer Assessment Feedback', type: 'textarea', fullWidth: true, placeholder: 'Comments on strengths and areas for improvement...' },
    ],
    columns: [
      {
        key: 'studentId',
        header: 'Student',
        render: (val, row, lookups) => renderRelation(val, row, 'studentId', 'students', lookups),
      },
      {
        key: 'subjectId',
        header: 'Subject',
        render: (val, row, lookups) => renderRelation(val, row, 'subjectId', 'subjects', lookups),
      },
      {
        key: 'marks',
        header: 'Score',
        render: (val) => <span style={{ fontWeight: 800, color: '#334155', fontSize: '0.95rem' }}>{Number(val || 0)} / 100</span>,
      },
      {
        key: 'grade',
        header: 'Grade',
        render: (val) => renderBadge(String(val || 'A'), 'active'),
      },
      { key: 'status', header: 'Status', render: (val) => renderStatus(val) },
      { key: 'createdAt', header: 'Recorded', render: (val) => formatDate(val) },
    ],
    stats: [
      { label: 'Total Recorded Grades', calculate: (items) => items.length, icon: <IconGrade size={18} />, color: '#334155', bg: '#f1f5f9' },
      {
        label: 'Average Score',
        calculate: (items) => items.length ? `${Math.round(items.reduce((sum, item) => sum + (Number(item.marks) || 0), 0) / items.length)} pts` : '—',
        icon: <IconGrade size={18} />,
        color: '#334155',
        bg: '#f1f5f9',
      },
    ],
  },

  resources: {
    title: 'Learning Resources & Materials',
    singularTitle: 'Learning Resource',
    subtitle: 'Manage lecture slides, readings, past examination papers, and course assets',
    icon: <IconResource size={18} />,
    themecolor: '#334155',
    fields: [
      { name: 'title', label: 'Resource Title', type: 'text', required: true, fullWidth: true, placeholder: 'e.g. Lecture 04 - Microservices Design Patterns.pdf' },
      {
        name: 'resourceType',
        label: 'Resource Type',
        type: 'select',
        defaultValue: 'lecture_notes',
        options: [
          { value: 'lecture_notes', label: 'Lecture Notes / Document' },
          { value: 'slides', label: 'Lecture Slide Deck' },
          { value: 'video', label: 'Recorded Lecture Video' },
          { value: 'past_paper', label: 'Past Exam / Test Paper' },
          { value: 'syllabus', label: 'Syllabus & Schedule' },
          { value: 'other', label: 'Supplementary Resource' },
        ],
      },
      {
        name: 'subjectId',
        label: 'Subject',
        type: 'relation',
        required: true,
        relationResource: 'subjects',
        placeholder: 'Select subject',
      },
      {
        name: 'classId',
        label: 'Class (Optional)',
        type: 'relation',
        relationResource: 'classes',
        placeholder: 'Select class (all if blank)',
      },
      { name: 'fileUrl', label: 'File Download URL / Cloud Link', type: 'url', fullWidth: true, placeholder: 'https://storage.echoclass.edu/materials/lecture-04.pdf' },
      { name: 'externalUrl', label: 'External Resource Link (Optional)', type: 'url', fullWidth: true, placeholder: 'https://youtube.com/watch?v=...' },
      { name: 'isPublished', label: 'Publish to Students Immediately', type: 'switch', defaultValue: true },
      { name: 'description', label: 'Material Description', type: 'textarea', fullWidth: true, placeholder: 'Brief summary of contents covered...' },
    ],
    columns: [
      {
        key: 'title',
        header: 'Resource Title',
        render: (val, row) => (
          <div>
            <div style={{ fontWeight: 700 }}>{String(val || '—')}</div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{String(row.resourceType || 'Document').replace('_', ' ')}</div>
          </div>
        ),
      },
      {
        key: 'subjectId',
        header: 'Subject',
        render: (val, row, lookups) => renderRelation(val, row, 'subjectId', 'subjects', lookups),
      },
      { key: 'resourceType', header: 'Category', render: (val) => renderBadge(String(val || 'Document').replace('_', ' '), 'info') },
      { key: 'isPublished', header: 'Visibility', render: (val) => renderStatus(val ? 'published' : 'draft') },
      { key: 'createdAt', header: 'Uploaded', render: (val) => formatDate(val) },
    ],
    stats: [
      { label: 'Total Resources', calculate: (items) => items.length, icon: <IconResource size={18} />, color: '#334155', bg: '#f1f5f9' },
    ],
  },

  feedback: {
    title: 'Student Course Feedback',
    singularTitle: 'Feedback Entry',
    subtitle: 'Review student ratings, course evaluation surveys, and anonymous teaching reviews',
    icon: <IconFeedback size={18} />,
    themecolor: '#334155',
    fields: [
      {
        name: 'lecturerId',
        label: 'Lecturer',
        type: 'relation',
        required: true,
        relationResource: 'lecturers',
        placeholder: 'Select lecturer',
      },
      {
        name: 'subjectId',
        label: 'Subject',
        type: 'relation',
        required: true,
        relationResource: 'subjects',
        placeholder: 'Select subject',
      },
      {
        name: 'rating',
        label: 'Overall Rating (1 - 5)',
        type: 'select',
        defaultValue: 5,
        options: [
          { value: 5, label: '⭐⭐⭐⭐⭐ (5/5) Outstanding' },
          { value: 4, label: '⭐⭐⭐⭐ (4/5) Very Good' },
          { value: 3, label: '⭐⭐⭐ (3/5) Satisfactory' },
          { value: 2, label: '⭐⭐ (2/5) Needs Improvement' },
          { value: 1, label: '⭐ (1/5) Poor' },
        ],
      },
      { name: 'isAnonymous', label: 'Submit Anonymously', type: 'switch', defaultValue: true },
      { name: 'comments', label: 'Feedback Comments', type: 'textarea', fullWidth: true, placeholder: 'Share your detailed feedback on lecture delivery and coursework...' },
    ],
    columns: [
      {
        key: 'rating',
        header: 'Rating',
        render: (val) => <span style={{ fontWeight: 800, color: '#334155', fontSize: '0.95rem' }}>{"Rating: "} ({String(val || 5)}/5)</span>,
      },
      {
        key: 'subjectId',
        header: 'Subject',
        render: (val, row, lookups) => renderRelation(val, row, 'subjectId', 'subjects', lookups),
      },
      {
        key: 'lecturerId',
        header: 'Lecturer',
        render: (val, row, lookups) => renderRelation(val, row, 'lecturerId', 'lecturers', lookups),
      },
      { key: 'comments', header: 'Comments', render: (val) => <span style={{ fontStyle: 'italic' }}>"{String(val || 'No written comments').slice(0, 60)}"</span> },
      { key: 'createdAt', header: 'Submitted', render: (val) => formatDate(val) },
    ],
    stats: [
      { label: 'Total Submissions', calculate: (items) => items.length, icon: <IconFeedback size={18} />, color: '#334155', bg: '#f1f5f9' },
    ],
  },

  'harassment-reports': {
    title: 'Harassment & Safety Reports',
    singularTitle: 'Harassment Report',
    subtitle: 'Confidential student and faculty safety grievances, incident investigations, and support',
    icon: <IconHarassment size={18} />,
    themecolor: '#334155',
    fields: [
      {
        name: 'category',
        label: 'Incident Category',
        type: 'select',
        defaultValue: 'harassment',
        options: [
          { value: 'harassment', label: 'Harassment' },
          { value: 'bullying', label: 'Bullying / Intimidation' },
          { value: 'discrimination', label: 'Discrimination' },
          { value: 'academic_misconduct', label: 'Academic Misconduct' },
          { value: 'other', label: 'Other Incident' },
        ],
      },
      { name: 'subject', label: 'Report Subject', type: 'text', required: true, fullWidth: true, placeholder: 'Summary of the incident' },
      { name: 'incidentDate', label: 'Incident Date', type: 'date' },
      { name: 'isConfidential', label: 'Keep Confidential', type: 'switch', defaultValue: true },
      {
        name: 'status',
        label: 'Investigation Status',
        type: 'select',
        defaultValue: 'submitted',
        options: [
          { value: 'submitted', label: 'Submitted (New)' },
          { value: 'under_review', label: 'Under Review' },
          { value: 'investigating', label: 'Investigating' },
          { value: 'resolved', label: 'Resolved' },
          { value: 'dismissed', label: 'Dismissed' },
        ],
      },
      { name: 'description', label: 'Detailed Description', type: 'textarea', required: true, fullWidth: true, placeholder: 'Please provide full context and dates of the incident...' },
    ],
    columns: [
      { key: 'subject', header: 'Incident Title', render: (val) => <span style={{ fontWeight: 700 }}>{String(val || '—')}</span> },
      { key: 'category', header: 'Category', render: (val) => renderBadge(String(val || 'other'), 'danger') },
      { key: 'incidentDate', header: 'Incident Date', render: (val) => formatDate(val) },
      { key: 'status', header: 'Status', render: (val) => renderStatus(val) },
      { key: 'createdAt', header: 'Reported On', render: (val) => formatDate(val) },
    ],
    stats: [
      { label: 'Total Reports', calculate: (items) => items.length, icon: <IconHarassment size={18} />, color: '#334155', bg: '#f1f5f9' },
      { label: 'Open Cases', calculate: (items) => items.filter((i) => ['submitted', 'under_review', 'investigating'].includes(String(i.status))).length, icon: '⏳', color: '#334155', bg: '#f1f5f9' },
    ],
  },

  announcements: {
    title: 'Announcements & Bulletins',
    singularTitle: 'Announcement',
    subtitle: 'Broadcast campus-wide notices, faculty updates, and urgent alerts',
    icon: <IconAnnouncement size={18} />,
    themecolor: '#334155',
    fields: [
      { name: 'title', label: 'Announcement Title', type: 'text', required: true, fullWidth: true, placeholder: 'e.g. End of Semester Examination Guidelines 2026' },
      {
        name: 'priority',
        label: 'Priority',
        type: 'select',
        defaultValue: 'normal',
        options: [
          { value: 'low', label: 'Low Priority' },
          { value: 'normal', label: 'Normal' },
          { value: 'high', label: 'High Priority' },
          { value: 'urgent', label: 'Urgent Alert' },
        ],
      },
      {
        name: 'targetRoles',
        label: 'Target Audience',
        type: 'select',
        defaultValue: 'all',
        options: [
          { value: 'all', label: 'All (Platform-Wide)' },
          { value: 'student', label: 'Students' },
          { value: 'lecturer', label: 'Lecturers' },
          { value: 'university_admin', label: 'University Admins' },
          { value: 'super_admin', label: 'Super Admins' },
        ],
      },
      { name: 'message', label: 'Announcement Message', type: 'textarea', required: true, fullWidth: true, placeholder: 'Write the complete announcement details...' },
    ],
    columns: [
      {
        key: 'title',
        header: 'Announcement',
        render: (val, row) => (
          <div>
            <div style={{ fontWeight: 700 }}>{String(val || '—')}</div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{String(row.message || '').slice(0, 70)}...</div>
          </div>
        ),
      },
      { key: 'priority', header: 'Priority', render: (val) => renderStatus(val) },
      { key: 'targetRoles', header: 'Target Audience', render: (val) => renderBadge(Array.isArray(val) ? val.join(', ') : String(val || 'All'), 'info') },
      { key: 'createdAt', header: 'Published On', render: (val) => formatDate(val) },
    ],
    stats: [
      { label: 'Total Announcements', calculate: (items) => items.length, icon: <IconAnnouncement size={18} />, color: '#334155', bg: '#f1f5f9' },
    ],
  },

  notifications: {
    title: 'Notifications & Alerts',
    singularTitle: 'Notification',
    subtitle: 'System alerts, task reminders, and personal broadcast updates',
    icon: <IconNotification size={18} />,
    themecolor: '#334155',
    fields: [
      { name: 'title', label: 'Notification Title', type: 'text', required: true, fullWidth: true, placeholder: 'e.g. New Grade Published' },
      {
        name: 'type',
        label: 'Alert Type',
        type: 'select',
        defaultValue: 'academic',
        options: [
          { value: 'system', label: 'System Notice' },
          { value: 'academic', label: 'Academic Update' },
          { value: 'reminder', label: 'Deadline Reminder' },
          { value: 'alert', label: 'Urgent Alert' },
        ],
      },
      { name: 'isRead', label: 'Mark as Read', type: 'switch', defaultValue: false },
      { name: 'message', label: 'Message Text', type: 'textarea', required: true, fullWidth: true, placeholder: 'Notification body text...' },
    ],
    columns: [
      {
        key: 'title',
        header: 'Notification',
        render: (val, row) => (
          <div>
            <div style={{ fontWeight: 700 }}>{String(val || '—')}</div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{String(row.message || '')}</div>
          </div>
        ),
      },
      { key: 'type', header: 'Type', render: (val) => renderBadge(String(val || 'system'), 'info') },
      { key: 'isRead', header: 'Status', render: (val) => renderBadge(val ? 'Read' : 'Unread', val ? 'secondary' : 'active') },
      { key: 'createdAt', header: 'Sent', render: (val) => formatDateTime(val) },
    ],
    stats: [
      { label: 'Total Notifications', calculate: (items) => items.length, icon: <IconNotification size={18} />, color: '#334155', bg: '#f1f5f9' },
    ],
  },
};
