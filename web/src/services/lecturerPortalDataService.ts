export interface LecturerClass {
  id: string;
  subjectCode: string;
  subjectName: string;
  batch: string;
  className: string;
  totalStudents: number;
  attendancePercentage: number;
  nextSession: string;
  room: string;
  building: string;
  semester: string;
}

export interface LecturerTimetableSlot {
  id: string;
  subjectCode: string;
  subjectName: string;
  batch: string;
  className: string;
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  startTime: string;
  endTime: string;
  room: string;
  building: string;
  semester: string;
}

export interface StudentAttendanceEntry {
  studentId: string;
  studentName: string;
  status: 'Present' | 'Absent' | 'Late' | 'Excused';
  remarks?: string;
}

export interface AttendanceSheet {
  id: string;
  subjectCode: string;
  batch: string;
  className: string;
  date: string;
  status: 'Draft' | 'Submitted';
  students: StudentAttendanceEntry[];
}

export interface LecturerAssignment {
  id: string;
  title: string;
  subjectCode: string;
  subjectName: string;
  batch: string;
  className: string;
  dueDate: string;
  totalMarks: number;
  instructions: string;
  attachedFile?: string;
  status: 'Draft' | 'Published';
  totalSubmissions: number;
  pendingSubmissions: number;
  createdAt: string;
}

export interface LecturerAssignmentSubmission {
  id: string;
  assignmentId: string;
  studentId: string;
  studentName: string;
  submittedFile: string;
  submittedAt: string;
  obtainedMarks?: number;
  feedback?: string;
  status: 'Pending' | 'Graded';
}

export interface LecturerPractical {
  id: string;
  title: string;
  subjectCode: string;
  subjectName: string;
  batch: string;
  dueDate: string;
  totalMarks: number;
  instructions: string;
  totalSubmissions: number;
  gradedCount: number;
}

export interface LecturerResource {
  id: string;
  title: string;
  subjectCode: string;
  subjectName: string;
  type: 'PDF' | 'Slides' | 'Notes' | 'Video';
  fileSize: string;
  uploadDate: string;
  downloadCount: number;
  fileUrl: string;
}

export interface StudentGradeRecord {
  studentId: string;
  studentName: string;
  subjectCode: string;
  assignmentScore: number;
  practicalScore: number;
  examScore: number;
  finalScore: number;
  finalGrade: string;
  status: 'Draft' | 'Published';
}

export interface LecturerAnnouncement {
  id: string;
  title: string;
  content: string;
  targetClass: string;
  publishDate: string;
  status: 'Published' | 'Scheduled' | 'Draft';
}

export interface LecturerNotification {
  id: string;
  title: string;
  message: string;
  category: 'Submission' | 'Attendance' | 'Grade' | 'Timetable' | 'System';
  timestamp: string;
  isRead: boolean;
}

export interface LecturerProfileData {
  id: string;
  lecturerId: string;
  name: string;
  email: string;
  phone: string;
  avatar: string;
  university: string;
  faculty: string;
  department: string;
  designation: string;
  qualifications: string;
  officeLocation: string;
  assignedSubjects: string[];
}


const initialProfile: LecturerProfileData = {
  id: 'lec_101',
  lecturerId: 'LEC-2026-904',
  name: 'Dr. Smith',
  email: 'dr.smith@echoclass.edu',
  phone: '+94 71 987 6543',
  avatar: 'DS',
  university: 'EchoTech University',
  faculty: 'Faculty of Computing & Technology',
  department: 'Department of Software Engineering',
  designation: 'Senior Professor & Software Architect',
  qualifications: 'Ph.D. in Software Engineering (MIT), M.Sc. Computing',
  officeLocation: 'Room 408, Tech Block A',
  assignedSubjects: ['SE301 - Software Architecture & Design', 'SE305 - Full-Stack Web Engineering'],
};

const initialClasses: LecturerClass[] = [
  { id: 'cls-1', subjectCode: 'SE301', subjectName: 'Software Architecture & Design', batch: 'SE Batch 2026', className: 'SE-3A', totalStudents: 45, attendancePercentage: 93.8, nextSession: 'Monday 08:30', room: 'Lab 304', building: 'Tech Block A', semester: 'Semester 1' },
  { id: 'cls-2', subjectCode: 'SE301', subjectName: 'Software Architecture & Design', batch: 'SE Batch 2026', className: 'SE-3B', totalStudents: 42, attendancePercentage: 91.2, nextSession: 'Monday 13:30', room: 'Lab 304', building: 'Tech Block A', semester: 'Semester 1' },
  { id: 'cls-3', subjectCode: 'SE305', subjectName: 'Full-Stack Web Engineering', batch: 'SE Batch 2025', className: 'SE-4A', totalStudents: 50, attendancePercentage: 96.0, nextSession: 'Friday 09:00', room: 'Lab 401', building: 'Tech Block A', semester: 'Semester 1' },
];

const initialTimetable: LecturerTimetableSlot[] = [
  { id: 'ltt-1', subjectCode: 'SE301', subjectName: 'Software Architecture & Design', batch: 'SE Batch 2026', className: 'SE-3A', day: 'Monday', startTime: '08:30', endTime: '10:30', room: 'Lab 304', building: 'Tech Block A', semester: 'Semester 1' },
  { id: 'ltt-2', subjectCode: 'SE301', subjectName: 'Software Architecture & Design', batch: 'SE Batch 2026', className: 'SE-3B', day: 'Monday', startTime: '13:30', endTime: '15:30', room: 'Lab 304', building: 'Tech Block A', semester: 'Semester 1' },
  { id: 'ltt-3', subjectCode: 'SE301', subjectName: 'Software Architecture & Design', batch: 'SE Batch 2026', className: 'SE-3A', day: 'Thursday', startTime: '13:30', endTime: '15:30', room: 'Lab 304', building: 'Tech Block A', semester: 'Semester 1' },
  { id: 'ltt-4', subjectCode: 'SE305', subjectName: 'Full-Stack Web Engineering', batch: 'SE Batch 2025', className: 'SE-4A', day: 'Friday', startTime: '09:00', endTime: '12:00', room: 'Lab 401', building: 'Tech Block A', semester: 'Semester 1' },
];

const initialAssignments: LecturerAssignment[] = [
  { id: 'lasg-1', title: 'Microservices Architecture Design & Domain Analysis', subjectCode: 'SE301', subjectName: 'Software Architecture & Design', batch: 'SE Batch 2026', className: 'SE-3A', dueDate: '2026-08-10', totalMarks: 100, instructions: 'Design document with C4 component diagrams.', status: 'Published', totalSubmissions: 38, pendingSubmissions: 12, createdAt: '2026-08-01' },
  { id: 'lasg-2', title: 'Full-Stack REST API Middleware Implementation', subjectCode: 'SE305', subjectName: 'Full-Stack Web Engineering', batch: 'SE Batch 2025', className: 'SE-4A', dueDate: '2026-07-28', totalMarks: 100, instructions: 'JWT authentication with refresh tokens.', status: 'Published', totalSubmissions: 48, pendingSubmissions: 0, createdAt: '2026-07-15' },
];

const initialSubmissions: LecturerAssignmentSubmission[] = [
  { id: 'sub-1', assignmentId: 'lasg-1', studentId: 'ST-2026-8841', studentName: 'Alex Rivera', submittedFile: 'alex_rivera_architecture_design.pdf', submittedAt: '2026-08-03 14:20', status: 'Pending' },
  { id: 'sub-2', assignmentId: 'lasg-1', studentId: 'ST-2026-8842', studentName: 'Sophia Martinez', submittedFile: 'sophia_m_microservices_c4.pdf', submittedAt: '2026-08-03 12:10', status: 'Pending' },
  { id: 'sub-3', assignmentId: 'lasg-2', studentId: 'ST-2026-8841', studentName: 'Alex Rivera', submittedFile: 'alex_rivera_jwt_auth.zip', submittedAt: '2026-07-27 18:30', obtainedMarks: 94, feedback: 'Excellent code structure and error handling!', status: 'Graded' },
];

const initialPracticals: LecturerPractical[] = [
  { id: 'lprac-1', title: 'Lab 04: Component Diagram Modeling in Enterprise Architect', subjectCode: 'SE301', subjectName: 'Software Architecture & Design', batch: 'SE Batch 2026', dueDate: '2026-08-08', totalMarks: 20, instructions: 'Model high availability load balancer routing.', totalSubmissions: 40, gradedCount: 25 },
];

const initialResources: LecturerResource[] = [
  { id: 'lres-1', title: 'Lecture 05: Microservices Patterns & Circuit Breakers', subjectCode: 'SE301', subjectName: 'Software Architecture & Design', type: 'PDF', fileSize: '4.8 MB', uploadDate: '2026-08-01', downloadCount: 84, fileUrl: '#' },
  { id: 'lres-2', title: 'Full-Stack React 19 State Management Video Walkthrough', subjectCode: 'SE305', subjectName: 'Full-Stack Web Engineering', type: 'Video', fileSize: '240 MB', uploadDate: '2026-07-20', downloadCount: 112, fileUrl: '#' },
];

const initialGrades: StudentGradeRecord[] = [
  { studentId: 'ST-2026-8841', studentName: 'Alex Rivera', subjectCode: 'SE301', assignmentScore: 94, practicalScore: 95, examScore: 90, finalScore: 92.5, finalGrade: 'A', status: 'Published' },
  { studentId: 'ST-2026-8842', studentName: 'Sophia Martinez', subjectCode: 'SE301', assignmentScore: 88, practicalScore: 90, examScore: 86, finalScore: 87.5, finalGrade: 'A-', status: 'Published' },
  { studentId: 'ST-2026-8843', studentName: 'Daniel Kim', subjectCode: 'SE301', assignmentScore: 72, practicalScore: 78, examScore: 70, finalScore: 72.8, finalGrade: 'B-', status: 'Draft' },
];

const initialAnnouncements: LecturerAnnouncement[] = [
  { id: 'lann-1', title: 'SE301 Lab Room Changed to Tech Block A Lab 304', content: 'Please note that Monday sessions will now take place in Lab 304.', targetClass: 'SE-3A & SE-3B', publishDate: '2026-08-01', status: 'Published' },
];

const initialNotifications: LecturerNotification[] = [
  { id: 'lnt-1', title: '12 New Assignment Submissions Received', message: 'Students from SE-3A submitted Microservices Architecture Design.', category: 'Submission', timestamp: '2026-08-03 14:30', isRead: false },
  { id: 'lnt-2', title: 'Attendance Submission Reminder', message: 'Please submit Monday 08:30 SE-3A attendance record.', category: 'Attendance', timestamp: '2026-08-03 10:45', isRead: false },
];


const getStored = <T>(key: string, fallback: T): T => {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const setStored = <T>(key: string, data: T): void => {
  try {
    if (typeof window !== 'undefined') localStorage.setItem(key, JSON.stringify(data));
  } catch (err) {
    console.warn(`Failed to save ${key}:`, err);
  }
};


export const lecturerPortalDataService = {
  // Profile
  getProfile: (): LecturerProfileData => getStored('lec_portal_profile', initialProfile),
  saveProfile: (data: LecturerProfileData) => setStored('lec_portal_profile', data),

  // Classes & Timetable
  getClasses: (): LecturerClass[] => getStored('lec_portal_classes', initialClasses),
  getTimetable: (): LecturerTimetableSlot[] => getStored('lec_portal_timetable', initialTimetable),

  // Attendance Sheets
  getAttendanceSheet: (subjectCode: string, className: string, date: string): AttendanceSheet => {
    const key = `lec_att_${subjectCode}_${className}_${date}`;
    const fallback: AttendanceSheet = {
      id: key,
      subjectCode,
      batch: 'SE Batch 2026',
      className,
      date,
      status: 'Draft',
      students: [
        { studentId: 'ST-2026-8841', studentName: 'Alex Rivera', status: 'Present', remarks: 'On time' },
        { studentId: 'ST-2026-8842', studentName: 'Sophia Martinez', status: 'Present', remarks: 'On time' },
        { studentId: 'ST-2026-8843', studentName: 'Daniel Kim', status: 'Late', remarks: '10m late' },
        { studentId: 'ST-2026-8844', studentName: 'Emily Watson', status: 'Present' },
        { studentId: 'ST-2026-8845', studentName: 'Lucas Brown', status: 'Excused', remarks: 'Medical notice' },
      ],
    };
    return getStored(key, fallback);
  },
  saveAttendanceSheet: (sheet: AttendanceSheet) => {
    const key = `lec_att_${sheet.subjectCode}_${sheet.className}_${sheet.date}`;
    setStored(key, sheet);
  },

  // Assignments & Submissions
  getAssignments: (): LecturerAssignment[] => getStored('lec_portal_assignments', initialAssignments),
  addAssignment: (asg: Omit<LecturerAssignment, 'id' | 'createdAt' | 'totalSubmissions' | 'pendingSubmissions'>): LecturerAssignment => {
    const list = getStored('lec_portal_assignments', initialAssignments);
    const newRecord: LecturerAssignment = {
      ...asg,
      id: `lasg-${Date.now()}`,
      createdAt: new Date().toISOString().split('T')[0],
      totalSubmissions: 0,
      pendingSubmissions: 0,
    };
    const updated = [newRecord, ...list];
    setStored('lec_portal_assignments', updated);
    return newRecord;
  },
  getSubmissions: (assignmentId?: string): LecturerAssignmentSubmission[] => {
    const list = getStored('lec_portal_submissions', initialSubmissions);
    if (assignmentId) return list.filter(s => s.assignmentId === assignmentId);
    return list;
  },
  gradeSubmission: (submissionId: string, marks: number, feedback: string) => {
    const list = getStored('lec_portal_submissions', initialSubmissions);
    const idx = list.findIndex(s => s.id === submissionId);
    if (idx >= 0) {
      list[idx] = { ...list[idx], obtainedMarks: marks, feedback, status: 'Graded' };
      setStored('lec_portal_submissions', list);
    }
  },

  // Practicals
  getPracticals: (): LecturerPractical[] => getStored('lec_portal_practicals', initialPracticals),
  addPractical: (prac: Omit<LecturerPractical, 'id' | 'totalSubmissions' | 'gradedCount'>) => {
    const list = getStored('lec_portal_practicals', initialPracticals);
    const newRecord: LecturerPractical = { ...prac, id: `lprac-${Date.now()}`, totalSubmissions: 0, gradedCount: 0 };
    setStored('lec_portal_practicals', [newRecord, ...list]);
  },

  // Learning Resources
  getResources: (): LecturerResource[] => getStored('lec_portal_resources', initialResources),
  addResource: (res: Omit<LecturerResource, 'id' | 'uploadDate' | 'downloadCount'>) => {
    const list = getStored('lec_portal_resources', initialResources);
    const newRecord: LecturerResource = { ...res, id: `lres-${Date.now()}`, uploadDate: new Date().toISOString().split('T')[0], downloadCount: 0 };
    setStored('lec_portal_resources', [newRecord, ...list]);
  },
  deleteResource: (id: string) => {
    const list = getStored('lec_portal_resources', initialResources);
    setStored('lec_portal_resources', list.filter(r => r.id !== id));
  },

  // Student Grades
  getGrades: (): StudentGradeRecord[] => getStored('lec_portal_grades', initialGrades),
  saveGrade: (studentId: string, updates: Partial<StudentGradeRecord>) => {
    const list = getStored('lec_portal_grades', initialGrades);
    const idx = list.findIndex(g => g.studentId === studentId);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...updates };
      setStored('lec_portal_grades', list);
    }
  },

  // Announcements
  getAnnouncements: (): LecturerAnnouncement[] => getStored('lec_portal_announcements', initialAnnouncements),
  addAnnouncement: (ann: Omit<LecturerAnnouncement, 'id' | 'publishDate'>) => {
    const list = getStored('lec_portal_announcements', initialAnnouncements);
    const newRecord: LecturerAnnouncement = { ...ann, id: `lann-${Date.now()}`, publishDate: new Date().toISOString().split('T')[0] };
    setStored('lec_portal_announcements', [newRecord, ...list]);
  },

  // Notifications
  getNotifications: (): LecturerNotification[] => getStored('lec_portal_notifications', initialNotifications),
  markNotificationRead: (id: string) => {
    const list = getStored('lec_portal_notifications', initialNotifications);
    const idx = list.findIndex(n => n.id === id);
    if (idx >= 0) {
      list[idx].isRead = true;
      setStored('lec_portal_notifications', list);
    }
  },
};
