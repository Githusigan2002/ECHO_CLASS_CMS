export interface TimetableSlot {
  id: string;
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  startTime: string;
  endTime: string;
  subjectCode: string;
  subjectName: string;
  lecturerName: string;
  classroom: string;
  building: string;
  classType: 'Lecture' | 'Lab' | 'Tutorial';
  semester: string;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  subjectCode: string;
  subjectName: string;
  lecturerName: string;
  status: 'Present' | 'Absent' | 'Late' | 'Excused';
  remarks?: string;
}

export interface Assignment {
  id: string;
  title: string;
  subjectCode: string;
  subjectName: string;
  lecturerName: string;
  dueDate: string;
  totalMarks: number;
  instructions: string;
  attachments?: string[];
  status: 'Pending' | 'Submitted' | 'Graded' | 'Overdue';
  obtainedMarks?: number;
  submittedFile?: string;
  submittedAt?: string;
  feedback?: string;
}

export interface PracticalExercise {
  id: string;
  title: string;
  subjectCode: string;
  subjectName: string;
  dueDate: string;
  totalMarks: number;
  instructions: string;
  status: 'Pending' | 'Submitted' | 'Graded';
  obtainedMarks?: number;
  submittedFile?: string;
  submittedAt?: string;
  feedback?: string;
}

export interface LearningResource {
  id: string;
  title: string;
  subjectCode: string;
  subjectName: string;
  semester: string;
  lecturerName: string;
  type: 'PDF' | 'Slides' | 'Notes' | 'Video' | 'Document';
  fileSize: string;
  uploadDate: string;
  downloadUrl: string;
}

export interface SubjectGrade {
  subjectCode: string;
  subjectName: string;
  credits: number;
  assignmentScore: number;
  practicalScore: number;
  examScore: number;
  finalGrade: string;
  gpaPoint: number;
}

export interface StudentFeedbackEntry {
  id: string;
  subjectCode: string;
  subjectName: string;
  lecturerName: string;
  rating: number;
  comments: string;
  date: string;
}

export interface AnonymousLecturerFeedback {
  id: string;
  lecturerName: string;
  subjectName: string;
  rating: number;
  teachingQualityRating: number;
  clarityRating: number;
  comments: string;
  submittedAt: string;
}

export interface HarassmentReport {
  id: string;
  category: 'Verbal Harassment' | 'Bullying / Intimidation' | 'Academic Bias' | 'Cyber Harassment' | 'Other';
  description: string;
  incidentDate: string;
  evidenceFile?: string;
  status: 'Submitted' | 'Under Investigation' | 'Resolution Actioned' | 'Closed';
  submittedAt: string;
  caseRef: string;
}

export interface StudentNotification {
  id: string;
  title: string;
  message: string;
  category: 'Assignment' | 'Timetable' | 'Attendance' | 'Grade' | 'Announcement';
  timestamp: string;
  isRead: boolean;
}

export interface StudentProfileData {
  id: string;
  studentId: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  avatar: string;
  university: string;
  faculty: string;
  department: string;
  course: string;
  batch: string;
  currentClass: string;
  semester: string;
  gpa: number;
  cgpa: number;
  attendancePercentage: number;
}


const initialProfile: StudentProfileData = {
  id: 'std_2026_01',
  studentId: 'ST-2026-8841',
  name: 'Alex Rivera',
  email: 'alex.student@echoclass.edu',
  phone: '+94 77 123 4567',
  address: 'No. 45, University Campus Housing, Colombo 03',
  avatar: 'AR',
  university: 'EchoTech University',
  faculty: 'Faculty of Computing & Technology',
  department: 'Department of Software Engineering',
  course: 'BSc (Hons) Software Engineering',
  batch: 'SE Batch 2026',
  currentClass: 'SE-3A (Year 3 - Semester 1)',
  semester: 'Semester 1',
  gpa: 3.84,
  cgpa: 3.79,
  attendancePercentage: 94.2,
};

const initialTimetable: TimetableSlot[] = [
  { id: 'tt-1', day: 'Monday', startTime: '08:30', endTime: '10:30', subjectCode: 'SE301', subjectName: 'Software Architecture & Design', lecturerName: 'Dr. Smith', classroom: 'Lab 304', building: 'Tech Block A', classType: 'Lecture', semester: 'Semester 1' },
  { id: 'tt-2', day: 'Monday', startTime: '11:00', endTime: '13:00', subjectCode: 'SE302', subjectName: 'Cloud Native Engineering', lecturerName: 'Prof. David Vance', classroom: 'Hall B', building: 'Innovation Tower', classType: 'Lecture', semester: 'Semester 1' },
  { id: 'tt-3', day: 'Tuesday', startTime: '09:00', endTime: '12:00', subjectCode: 'SE303', subjectName: 'DevOps & CI/CD Pipelines', lecturerName: 'Dr. Sarah Chen', classroom: 'Lab 102', building: 'Tech Block B', classType: 'Lab', semester: 'Semester 1' },
  { id: 'tt-4', day: 'Wednesday', startTime: '10:00', endTime: '12:00', subjectCode: 'SE304', subjectName: 'Database Security & Governance', lecturerName: 'Mr. James Miller', classroom: 'Room 201', building: 'Main Academic Building', classType: 'Lecture', semester: 'Semester 1' },
  { id: 'tt-5', day: 'Thursday', startTime: '13:30', endTime: '15:30', subjectCode: 'SE301', subjectName: 'Software Architecture & Design', lecturerName: 'Dr. Smith', classroom: 'Lab 304', building: 'Tech Block A', classType: 'Tutorial', semester: 'Semester 1' },
  { id: 'tt-6', day: 'Friday', startTime: '09:00', endTime: '12:00', subjectCode: 'SE305', subjectName: 'Full-Stack Web Engineering', lecturerName: 'Dr. Michael Scott', classroom: 'Lab 401', building: 'Tech Block A', classType: 'Lab', semester: 'Semester 1' },
];

const initialAttendance: AttendanceRecord[] = [
  { id: 'att-1', date: '2026-08-03', subjectCode: 'SE301', subjectName: 'Software Architecture & Design', lecturerName: 'Dr. Smith', status: 'Present', remarks: 'On time' },
  { id: 'att-2', date: '2026-08-03', subjectCode: 'SE302', subjectName: 'Cloud Native Engineering', lecturerName: 'Prof. David Vance', status: 'Present', remarks: 'On time' },
  { id: 'att-3', date: '2026-07-31', subjectCode: 'SE305', subjectName: 'Full-Stack Web Engineering', lecturerName: 'Dr. Michael Scott', status: 'Present', remarks: 'Lab completed' },
  { id: 'att-4', date: '2026-07-30', subjectCode: 'SE301', subjectName: 'Software Architecture & Design', lecturerName: 'Dr. Smith', status: 'Late', remarks: 'Arrived 10 mins late' },
  { id: 'att-5', date: '2026-07-29', subjectCode: 'SE304', subjectName: 'Database Security & Governance', lecturerName: 'Mr. James Miller', status: 'Present' },
  { id: 'att-6', date: '2026-07-28', subjectCode: 'SE303', subjectName: 'DevOps & CI/CD Pipelines', lecturerName: 'Dr. Sarah Chen', status: 'Excused', remarks: 'Medical notice submitted' },
];

const initialAssignments: Assignment[] = [
  {
    id: 'asg-1',
    title: 'Microservices Architecture Design & Domain Analysis',
    subjectCode: 'SE301',
    subjectName: 'Software Architecture & Design',
    lecturerName: 'Dr. Smith',
    dueDate: '2026-08-10',
    totalMarks: 100,
    instructions: 'Submit a complete architectural design document including C4 Component Diagrams and Event-Driven messaging schema.',
    status: 'Pending',
  },
  {
    id: 'asg-2',
    title: 'Docker Containerization & Kubernetes Deployment',
    subjectCode: 'SE302',
    subjectName: 'Cloud Native Engineering',
    lecturerName: 'Prof. David Vance',
    dueDate: '2026-08-15',
    totalMarks: 50,
    instructions: 'Create Dockerfiles and Helm charts for a 3-tier React + Node + PostgreSQL web application.',
    status: 'Pending',
  },
  {
    id: 'asg-3',
    title: 'REST API & Authentication Middleware Implementation',
    subjectCode: 'SE305',
    subjectName: 'Full-Stack Web Engineering',
    lecturerName: 'Dr. Michael Scott',
    dueDate: '2026-07-28',
    totalMarks: 100,
    instructions: 'Build JWT role-based authorization with refresh tokens.',
    status: 'Graded',
    obtainedMarks: 94,
    submittedFile: 'alex_rivera_jwt_auth_assignment.zip',
    submittedAt: '2026-07-27 18:30',
    feedback: 'Excellent code structure! Very clean middleware error handling.',
  },
];

const initialPracticals: PracticalExercise[] = [
  {
    id: 'prac-1',
    title: 'Lab 04: GitHub Actions CI/CD Pipeline Automation',
    subjectCode: 'SE303',
    subjectName: 'DevOps & CI/CD Pipelines',
    dueDate: '2026-08-08',
    totalMarks: 20,
    instructions: 'Configure automated linting, unit testing, and Docker hub image deployment on push to main branch.',
    status: 'Pending',
  },
  {
    id: 'prac-2',
    title: 'Lab 03: PostgreSQL Query Optimization & Indexing',
    subjectCode: 'SE304',
    subjectName: 'Database Security & Governance',
    dueDate: '2026-07-29',
    totalMarks: 20,
    instructions: 'Optimize slow queries using EXPLAIN ANALYZE and B-Tree indexes.',
    status: 'Graded',
    obtainedMarks: 19,
    submittedFile: 'query_optimization_lab3.sql',
    submittedAt: '2026-07-28 20:15',
    feedback: 'Great index optimization analysis.',
  },
];

const initialResources: LearningResource[] = [
  { id: 'res-1', title: 'Lecture 05: Microservices Patterns & Circuit Breakers', subjectCode: 'SE301', subjectName: 'Software Architecture & Design', semester: 'Semester 1', lecturerName: 'Dr. Smith', type: 'PDF', fileSize: '4.8 MB', uploadDate: '2026-08-01', downloadUrl: '#' },
  { id: 'res-2', title: 'Kubernetes Cluster Architecture Slides', subjectCode: 'SE302', subjectName: 'Cloud Native Engineering', semester: 'Semester 1', lecturerName: 'Prof. David Vance', type: 'Slides', fileSize: '12.4 MB', uploadDate: '2026-07-29', downloadUrl: '#' },
  { id: 'res-3', title: 'DevOps CI/CD Script Templates & Guide', subjectCode: 'SE303', subjectName: 'DevOps & CI/CD Pipelines', semester: 'Semester 1', lecturerName: 'Dr. Sarah Chen', type: 'Notes', fileSize: '1.2 MB', uploadDate: '2026-07-25', downloadUrl: '#' },
  { id: 'res-4', title: 'Full-Stack React 19 State Management Video Walkthrough', subjectCode: 'SE305', subjectName: 'Full-Stack Web Engineering', semester: 'Semester 1', lecturerName: 'Dr. Michael Scott', type: 'Video', fileSize: '240 MB', uploadDate: '2026-07-20', downloadUrl: '#' },
];

const initialGrades: SubjectGrade[] = [
  { subjectCode: 'SE301', subjectName: 'Software Architecture & Design', credits: 4, assignmentScore: 92, practicalScore: 95, examScore: 88, finalGrade: 'A', gpaPoint: 4.0 },
  { subjectCode: 'SE302', subjectName: 'Cloud Native Engineering', credits: 4, assignmentScore: 88, practicalScore: 90, examScore: 86, finalGrade: 'A-', gpaPoint: 3.7 },
  { subjectCode: 'SE303', subjectName: 'DevOps & CI/CD Pipelines', credits: 3, assignmentScore: 95, practicalScore: 94, examScore: 92, finalGrade: 'A', gpaPoint: 4.0 },
  { subjectCode: 'SE304', subjectName: 'Database Security & Governance', credits: 3, assignmentScore: 85, practicalScore: 88, examScore: 84, finalGrade: 'B+', gpaPoint: 3.3 },
  { subjectCode: 'SE305', subjectName: 'Full-Stack Web Engineering', credits: 4, assignmentScore: 94, practicalScore: 96, examScore: 91, finalGrade: 'A', gpaPoint: 4.0 },
];

const initialNotifications: StudentNotification[] = [
  { id: 'nt-1', title: 'Assignment Reminder: SE301 Architecture Design Due in 7 Days', message: 'Please submit your microservices design document before August 10th 23:59.', category: 'Assignment', timestamp: '2026-08-03 09:00', isRead: false },
  { id: 'nt-2', title: 'Grade Released: SE305 REST API Middleware', message: 'Dr. Michael Scott has published marks for Assignment 1. You scored 94/100.', category: 'Grade', timestamp: '2026-08-02 16:30', isRead: false },
  { id: 'nt-3', title: 'Timetable Change: SE303 Lab Moved to Room 102', message: 'Tuesday DevOps lab session will be held in Tech Block B Room 102.', category: 'Timetable', timestamp: '2026-08-01 11:15', isRead: true },
];

const initialHarassmentReports: HarassmentReport[] = [
  {
    id: 'hr-1',
    category: 'Bullying / Intimidation',
    description: 'Confidential inquiry regarding lab access privileges and fair group work participation.',
    incidentDate: '2026-07-26',
    status: 'Under Investigation',
    submittedAt: '2026-07-27 14:00',
    caseRef: 'CASE-2026-092',
  },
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


export const studentPortalDataService = {
  // Profile
  getProfile: (): StudentProfileData => getStored('std_portal_profile', initialProfile),
  saveProfile: (data: StudentProfileData) => setStored('std_portal_profile', data),

  // Timetable
  getTimetable: (): TimetableSlot[] => getStored('std_portal_timetable', initialTimetable),

  // Attendance
  getAttendance: (): AttendanceRecord[] => getStored('std_portal_attendance', initialAttendance),

  // Assignments & Submissions
  getAssignments: (): Assignment[] => getStored('std_portal_assignments', initialAssignments),
  submitAssignment: (assignmentId: string, fileName: string): Assignment | undefined => {
    const list = getStored('std_portal_assignments', initialAssignments);
    const idx = list.findIndex(a => a.id === assignmentId);
    if (idx >= 0) {
      list[idx] = {
        ...list[idx],
        status: 'Submitted',
        submittedFile: fileName,
        submittedAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
      };
      setStored('std_portal_assignments', list);
      return list[idx];
    }
    return undefined;
  },

  // Practical Exercises
  getPracticals: (): PracticalExercise[] => getStored('std_portal_practicals', initialPracticals),
  submitPractical: (practicalId: string, fileName: string): PracticalExercise | undefined => {
    const list = getStored('std_portal_practicals', initialPracticals);
    const idx = list.findIndex(p => p.id === practicalId);
    if (idx >= 0) {
      list[idx] = {
        ...list[idx],
        status: 'Submitted',
        submittedFile: fileName,
        submittedAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
      };
      setStored('std_portal_practicals', list);
      return list[idx];
    }
    return undefined;
  },

  // Learning Resources
  getResources: (): LearningResource[] => getStored('std_portal_resources', initialResources),

  // Grades
  getGrades: (): SubjectGrade[] => getStored('std_portal_grades', initialGrades),

  // Feedback
  getFeedbackEntries: (): StudentFeedbackEntry[] => getStored('std_portal_feedback', []),
  addFeedback: (entry: Omit<StudentFeedbackEntry, 'id' | 'date'>) => {
    const list = getStored('std_portal_feedback', []);
    const newRecord: StudentFeedbackEntry = {
      ...entry,
      id: `fb-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
    };
    setStored('std_portal_feedback', [newRecord, ...list]);
  },

  // Anonymous Lecturer Feedback
  getAnonymousFeedback: (): AnonymousLecturerFeedback[] => getStored('std_portal_anon_feedback', []),
  addAnonymousFeedback: (entry: Omit<AnonymousLecturerFeedback, 'id' | 'submittedAt'>) => {
    const list = getStored('std_portal_anon_feedback', []);
    const newRecord: AnonymousLecturerFeedback = {
      ...entry,
      id: `anon-${Date.now()}`,
      submittedAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
    };
    setStored('std_portal_anon_feedback', [newRecord, ...list]);
  },

  // Harassment Reports
  getHarassmentReports: (): HarassmentReport[] => getStored('std_portal_harassment', initialHarassmentReports),
  addHarassmentReport: (report: Omit<HarassmentReport, 'id' | 'submittedAt' | 'status' | 'caseRef'>): HarassmentReport => {
    const list = getStored('std_portal_harassment', initialHarassmentReports);
    const newRecord: HarassmentReport = {
      ...report,
      id: `hr-${Date.now()}`,
      submittedAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
      status: 'Submitted',
      caseRef: `CASE-2026-${Math.floor(100 + Math.random() * 900)}`,
    };
    const updated = [newRecord, ...list];
    setStored('std_portal_harassment', updated);
    return newRecord;
  },

  // Notifications
  getNotifications: (): StudentNotification[] => getStored('std_portal_notifications', initialNotifications),
  markNotificationRead: (id: string) => {
    const list = getStored('std_portal_notifications', initialNotifications);
    const idx = list.findIndex(n => n.id === id);
    if (idx >= 0) {
      list[idx].isRead = true;
      setStored('std_portal_notifications', list);
    }
  },
};
