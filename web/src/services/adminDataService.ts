export interface Faculty {
  id: string;
  name: string;
  code: string;
  dean: string;
  email: string;
  phone: string;
  departmentCount: number;
  status: 'Active' | 'Inactive';
  establishedYear: number;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  facultyId: string;
  facultyName: string;
  hod: string;           // Head of Department
  hodEmail: string;
  courseCount: number;
  lecturerCount: number;
  studentCount: number;
  status: 'Active' | 'Inactive';
}

export interface CourseProgram {
  id: string;
  code: string;
  title: string;
  departmentId: string;
  department: string;
  degreeType: 'Bachelor' | 'Master' | 'Diploma' | 'Certificate';
  durationYears: number;
  totalCredits: number;
  totalModules: number;
  coordinator: string;
  intakeCapacity: number;
  status: 'Active' | 'Under Review' | 'Inactive';
}

export interface Batch {
  id: string;
  name: string;
  courseId: string;
  courseName: string;
  courseCode: string;
  academicYear: string;
  startDate: string;
  endDate: string;
  intake: number;
  currentEnrolled: number;
  status: 'Active' | 'Completed' | 'Upcoming';
}

export interface SubjectModule {
  id: string;
  code: string;
  title: string;
  credits: number;
  courseId: string;
  department: string;
  semester: string;
  yearLevel: number;
  assignedLecturerId: string;
  assignedLecturer: string;
  type: 'Compulsory' | 'Elective';
  status: 'Active' | 'Archived';
}

export interface ClassSession {
  id: string;
  classCode: string;
  subjectCode: string;
  subjectTitle: string;
  roomNumber: string;
  building: string;
  capacity: number;
  enrolledCount: number;
  lecturerName: string;
  batchName: string;
  type: 'Lecture' | 'Lab' | 'Tutorial';
  status: 'Ongoing' | 'Scheduled' | 'Completed' | 'Cancelled';
}

export interface TimetableSlot {
  id: string;
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday';
  timeSlot: string;
  subjectCode: string;
  subjectTitle: string;
  room: string;
  lecturer: string;
  classCode: string;
  batchName: string;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  classCode: string;
  subjectTitle: string;
  batchName: string;
  totalStudents: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  aiAccuracy: string;
  markedBy: string;
}

export interface PracticalExercise {
  id: string;
  labCode: string;
  title: string;
  subjectCode: string;
  subject: string;
  batchName: string;
  instructions: string;
  dueDate: string;
  maxScore: number;
  submissionsCount: number;
  gradedCount: number;
  status: 'Open' | 'Closed' | 'Grading';
}

export interface AssignmentItem {
  id: string;
  title: string;
  subjectCode: string;
  subjectName: string;
  batchName: string;
  description: string;
  dueDate: string;
  totalMarks: number;
  totalSubmissions: number;
  totalGraded: number;
  submissionType: 'File Upload' | 'Online Text' | 'Both';
  status: 'Active' | 'Grading' | 'Closed';
}

export interface LearningResource {
  id: string;
  title: string;
  type: 'PDF Slide' | 'Lab Guide' | 'Video Lecture' | 'Source Code' | 'E-Book' | 'Link';
  subjectCode: string;
  subjectName: string;
  uploadedBy: string;
  uploadedById: string;
  fileSize: string;
  downloadsCount: number;
  uploadDate: string;
  isPublic: boolean;
}

export interface Grade {
  id: string;
  studentId: string;
  studentName: string;
  registrationNo: string;
  subjectCode: string;
  subjectName: string;
  semester: string;
  academicYear: string;
  assignmentScore: number;
  practicalScore: number;
  midtermScore: number;
  finalScore: number;
  totalScore: number;
  grade: 'A+' | 'A' | 'A-' | 'B+' | 'B' | 'B-' | 'C+' | 'C' | 'D' | 'F';
  gpa: number;
  status: 'Provisional' | 'Confirmed' | 'Under Review';
}

export interface FeedbackReport {
  id: string;
  type: 'Lecturer Feedback' | 'Course Feedback' | 'Platform Feedback';
  subject: string;
  subjectCode: string;
  lecturerName: string;
  batchName: string;
  rating: number;
  comment: string;
  isAnonymous: boolean;
  date: string;
  status: 'Open' | 'Reviewed' | 'Resolved';
}

export interface HarassmentReport {
  id: string;
  reportCode: string;
  category: 'Verbal Harassment' | 'Physical Harassment' | 'Sexual Harassment' | 'Discrimination' | 'Bullying' | 'Other';
  description: string;
  reportedAgainst: string;
  reportedAgainstRole: 'Lecturer' | 'Student' | 'Staff';
  isAnonymous: boolean;
  reporterName?: string;
  incidentDate: string;
  reportedDate: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Submitted' | 'Under Review' | 'Investigating' | 'Resolved' | 'Dismissed';
  assignedTo?: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  category: 'Campus Wide' | 'Academic' | 'Exam' | 'Emergency' | 'Event';
  targetAudience: 'All' | 'Students' | 'Lecturers' | 'Staff' | 'Specific Batch';
  targetBatch?: string;
  publishDate: string;
  expiryDate?: string;
  author: string;
  authorRole: string;
  isPinned: boolean;
  isPublished: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type: 'Info' | 'Warning' | 'Success' | 'Error';
  category: 'System' | 'Security' | 'Academic' | 'Attendance' | 'Assignment';
  recipientId?: string;
}

export interface University {
  id: string;
  name: string;
  code: string;
  address: string;
  city: string;
  country: string;
  website: string;
  adminName: string;
  adminEmail: string;
  adminPhone: string;
  subscriptionPlan: 'Starter' | 'Professional' | 'Enterprise';
  maxStudents: number;
  currentStudents: number;
  establishedYear: number;
  status: 'Active' | 'Suspended' | 'Trial';
}


const initialUniversities: University[] = [
  {
    id: 'u1',
    name: 'EchoTech University',
    code: 'ETU',
    address: '123 University Avenue, Knowledge Park',
    city: 'Colombo',
    country: 'Sri Lanka',
    website: 'https://echotech.edu.lk',
    adminName: 'Prof. James Wilson',
    adminEmail: 'admin@echotech.edu.lk',
    adminPhone: '+94 11 2345678',
    subscriptionPlan: 'Professional',
    maxStudents: 5000,
    currentStudents: 247,
    establishedYear: 2015,
    status: 'Active',
  },
  {
    id: 'u2',
    name: 'Apex Institute of Technology',
    code: 'AIT',
    address: '45 Innovation Boulevard, Tech District',
    city: 'Singapore',
    country: 'Singapore',
    website: 'https://apextech.edu.sg',
    adminName: 'Dr. Sarah Chen',
    adminEmail: 's.chen@apextech.edu.sg',
    adminPhone: '+65 6789 0123',
    subscriptionPlan: 'Enterprise',
    maxStudents: 10000,
    currentStudents: 1840,
    establishedYear: 2010,
    status: 'Active',
  },
  {
    id: 'u3',
    name: 'Metropolitan State College',
    code: 'MSC',
    address: '788 Central Street',
    city: 'London',
    country: 'United Kingdom',
    website: 'https://metstate.ac.uk',
    adminName: 'Edward Thorne',
    adminEmail: 'e.thorne@metstate.ac.uk',
    adminPhone: '+44 20 7946 0912',
    subscriptionPlan: 'Starter',
    maxStudents: 1000,
    currentStudents: 120,
    establishedYear: 2021,
    status: 'Trial',
  },
  {
    id: 'u4',
    name: 'Horizon International Academy',
    code: 'HIA',
    address: '12 Maritime Way',
    city: 'Sydney',
    country: 'Australia',
    website: 'https://horizon.edu.au',
    adminName: 'Marcus Vance',
    adminEmail: 'm.vance@horizon.edu.au',
    adminPhone: '+61 2 9876 5432',
    subscriptionPlan: 'Professional',
    maxStudents: 3000,
    currentStudents: 450,
    establishedYear: 2017,
    status: 'Suspended',
  },
  {
    id: 'u5',
    name: 'St. Jude College of Health & Science',
    code: 'SJC',
    address: '900 Medical Park Way',
    city: 'Toronto',
    country: 'Canada',
    website: 'https://stjude.edu.ca',
    adminName: 'Dr. Elizabeth Taylor',
    adminEmail: 'e.taylor@stjude.edu.ca',
    adminPhone: '+1 416 555 0199',
    subscriptionPlan: 'Enterprise',
    maxStudents: 15000,
    currentStudents: 3100,
    establishedYear: 2005,
    status: 'Active',
  },
];

const initialFaculties: Faculty[] = [
  { id: 'f1', name: 'Faculty of Computing & Information Technology', code: 'FCIT', dean: 'Prof. Alan Turing', email: 'fcit@echotech.edu.lk', phone: '+94 11 2345679', departmentCount: 3, status: 'Active', establishedYear: 2015 },
  { id: 'f2', name: 'Faculty of Engineering & Technology', code: 'FET',  dean: 'Prof. Grace Hopper', email: 'fet@echotech.edu.lk',  phone: '+94 11 2345680', departmentCount: 2, status: 'Active', establishedYear: 2018 },
];

const initialDepartments: Department[] = [
  { id: 'd1', name: 'Software Engineering', code: 'SE', facultyId: 'f1', facultyName: 'Faculty of Computing & IT', hod: 'Dr. Robert Smith', hodEmail: 'rsmith@echotech.edu.lk', courseCount: 2, lecturerCount: 6, studentCount: 98, status: 'Active' },
  { id: 'd2', name: 'Data Science & AI',    code: 'DS', facultyId: 'f1', facultyName: 'Faculty of Computing & IT', hod: 'Prof. Helen Vance', hodEmail: 'hvance@echotech.edu.lk', courseCount: 1, lecturerCount: 4, studentCount: 67, status: 'Active' },
  { id: 'd3', name: 'Computer Science',     code: 'CS', facultyId: 'f1', facultyName: 'Faculty of Computing & IT', hod: 'Dr. Lisa Park',    hodEmail: 'lpark@echotech.edu.lk',  courseCount: 1, lecturerCount: 5, studentCount: 54, status: 'Active' },
  { id: 'd4', name: 'Cybersecurity',        code: 'CY', facultyId: 'f2', facultyName: 'Faculty of Engineering', hod: 'Ms. Clara Oswald', hodEmail: 'coswald@echotech.edu.lk', courseCount: 1, lecturerCount: 3, studentCount: 28, status: 'Active' },
];

const initialCourses: CourseProgram[] = [
  { id: 'c1', code: 'BSC-SE',  title: 'BSc (Hons) Software Engineering',  departmentId: 'd1', department: 'Software Engineering', degreeType: 'Bachelor', durationYears: 4, totalCredits: 120, totalModules: 24, coordinator: 'Dr. Robert Smith',  intakeCapacity: 50, status: 'Active' },
  { id: 'c2', code: 'BSC-DS',  title: 'BSc (Hons) Data Science & AI',      departmentId: 'd2', department: 'Data Science & AI',   degreeType: 'Bachelor', durationYears: 4, totalCredits: 120, totalModules: 22, coordinator: 'Prof. Helen Vance', intakeCapacity: 40, status: 'Active' },
  { id: 'c3', code: 'BSC-CS',  title: 'BSc (Hons) Computer Science',        departmentId: 'd3', department: 'Computer Science',    degreeType: 'Bachelor', durationYears: 4, totalCredits: 120, totalModules: 24, coordinator: 'Dr. Lisa Park',    intakeCapacity: 45, status: 'Active' },
  { id: 'c4', code: 'BSC-CY',  title: 'BSc (Hons) Cybersecurity',           departmentId: 'd4', department: 'Cybersecurity',       degreeType: 'Bachelor', durationYears: 3, totalCredits: 90,  totalModules: 18, coordinator: 'Ms. Clara Oswald', intakeCapacity: 30, status: 'Active' },
  { id: 'c5', code: 'DIP-WD',  title: 'Diploma in Web Development',         departmentId: 'd1', department: 'Software Engineering', degreeType: 'Diploma',  durationYears: 1, totalCredits: 30,  totalModules: 6,  coordinator: 'Dr. Robert Smith',  intakeCapacity: 60, status: 'Active' },
];

const initialBatches: Batch[] = [
  { id: 'b1', name: 'SE-2023-A', courseId: 'c1', courseName: 'BSc Software Engineering', courseCode: 'BSC-SE', academicYear: '2023/2024', startDate: '2023-09-01', endDate: '2027-06-30', intake: 50, currentEnrolled: 48, status: 'Active' },
  { id: 'b2', name: 'SE-2024-A', courseId: 'c1', courseName: 'BSc Software Engineering', courseCode: 'BSC-SE', academicYear: '2024/2025', startDate: '2024-09-01', endDate: '2028-06-30', intake: 50, currentEnrolled: 47, status: 'Active' },
  { id: 'b3', name: 'DS-2024-A', courseId: 'c2', courseName: 'BSc Data Science & AI',    courseCode: 'BSC-DS', academicYear: '2024/2025', startDate: '2024-09-01', endDate: '2028-06-30', intake: 40, currentEnrolled: 38, status: 'Active' },
  { id: 'b4', name: 'CY-2025-A', courseId: 'c4', courseName: 'BSc Cybersecurity',         courseCode: 'BSC-CY', academicYear: '2025/2026', startDate: '2025-09-01', endDate: '2028-06-30', intake: 30, currentEnrolled: 27, status: 'Active' },
  { id: 'b5', name: 'SE-2022-A', courseId: 'c1', courseName: 'BSc Software Engineering', courseCode: 'BSC-SE', academicYear: '2022/2023', startDate: '2022-09-01', endDate: '2026-06-30', intake: 45, currentEnrolled: 45, status: 'Active' },
];

const initialSubjects: SubjectModule[] = [
  { id: 's1', code: 'CS301', title: 'Web Systems Architecture',        credits: 4, courseId: 'c1', department: 'Software Engineering', semester: 'Semester 1', yearLevel: 3, assignedLecturerId: 'l1', assignedLecturer: 'Dr. Robert Smith',  type: 'Compulsory', status: 'Active' },
  { id: 's2', code: 'CS401', title: 'Cloud Native Computing',           credits: 4, courseId: 'c1', department: 'Software Engineering', semester: 'Semester 2', yearLevel: 4, assignedLecturerId: 'l1', assignedLecturer: 'Dr. Robert Smith',  type: 'Compulsory', status: 'Active' },
  { id: 's3', code: 'DS205', title: 'Machine Learning & Neural Nets',  credits: 4, courseId: 'c2', department: 'Data Science & AI',   semester: 'Semester 1', yearLevel: 2, assignedLecturerId: 'l2', assignedLecturer: 'Prof. Helen Vance', type: 'Compulsory', status: 'Active' },
  { id: 's4', code: 'CY101', title: 'Network Security Fundamentals',   credits: 3, courseId: 'c4', department: 'Cybersecurity',       semester: 'Semester 1', yearLevel: 1, assignedLecturerId: 'l3', assignedLecturer: 'Ms. Clara Oswald', type: 'Compulsory', status: 'Active' },
  { id: 's5', code: 'CS201', title: 'Object-Oriented Programming',     credits: 4, courseId: 'c1', department: 'Software Engineering', semester: 'Semester 1', yearLevel: 2, assignedLecturerId: 'l4', assignedLecturer: 'Mr. David Lee',    type: 'Compulsory', status: 'Active' },
  { id: 's6', code: 'DS301', title: 'Big Data Analytics',               credits: 3, courseId: 'c2', department: 'Data Science & AI',   semester: 'Semester 2', yearLevel: 3, assignedLecturerId: 'l2', assignedLecturer: 'Prof. Helen Vance', type: 'Elective',   status: 'Active' },
];

const initialClasses: ClassSession[] = [
  { id: 'cl1', classCode: 'LEC-CS301-A', subjectCode: 'CS301', subjectTitle: 'Web Systems Architecture', roomNumber: '101', building: 'Auditorium', capacity: 120, enrolledCount: 94, lecturerName: 'Dr. Robert Smith', batchName: 'SE-2023-A', type: 'Lecture', status: 'Ongoing' },
  { id: 'cl2', classCode: 'LAB-DS205-B', subjectCode: 'DS205', subjectTitle: 'Machine Learning Lab',     roomNumber: '304', building: 'AI Lab',     capacity: 35,  enrolledCount: 32, lecturerName: 'Prof. Helen Vance', batchName: 'DS-2024-A', type: 'Lab',     status: 'Scheduled' },
  { id: 'cl3', classCode: 'LEC-CY101-A', subjectCode: 'CY101', subjectTitle: 'Network Security',         roomNumber: '202', building: 'Tech Lab',   capacity: 60,  enrolledCount: 48, lecturerName: 'Ms. Clara Oswald',  batchName: 'CY-2025-A', type: 'Lecture', status: 'Completed' },
  { id: 'cl4', classCode: 'LEC-CS401-A', subjectCode: 'CS401', subjectTitle: 'Cloud Native Computing',   roomNumber: '204', building: 'Building B', capacity: 80,  enrolledCount: 74, lecturerName: 'Dr. Robert Smith',  batchName: 'SE-2022-A', type: 'Lecture', status: 'Ongoing' },
];

const initialTimetable: TimetableSlot[] = [
  { id: 't1', day: 'Monday',    timeSlot: '09:00 - 11:00', subjectCode: 'CS301', subjectTitle: 'Web Systems Architecture', room: 'Aud. 101',       lecturer: 'Dr. Robert Smith',  classCode: 'LEC-CS301-A', batchName: 'SE-2023-A' },
  { id: 't2', day: 'Monday',    timeSlot: '11:30 - 13:30', subjectCode: 'DS205', subjectTitle: 'Machine Learning Lab',     room: 'AI Lab 304',     lecturer: 'Prof. Helen Vance', classCode: 'LAB-DS205-B', batchName: 'DS-2024-A' },
  { id: 't3', day: 'Tuesday',   timeSlot: '10:00 - 12:00', subjectCode: 'CY101', subjectTitle: 'Network Security',         room: 'Tech Lab 202',   lecturer: 'Ms. Clara Oswald',  classCode: 'LEC-CY101-A', batchName: 'CY-2025-A' },
  { id: 't4', day: 'Wednesday', timeSlot: '14:00 - 16:00', subjectCode: 'CS401', subjectTitle: 'Cloud Native Computing',   room: 'Building B-204', lecturer: 'Dr. Robert Smith',  classCode: 'LEC-CS401-A', batchName: 'SE-2022-A' },
  { id: 't5', day: 'Thursday',  timeSlot: '09:00 - 11:00', subjectCode: 'CS201', subjectTitle: 'Object-Oriented Prog.',   room: 'Lab 105',        lecturer: 'Mr. David Lee',    classCode: 'LEC-CS201-A', batchName: 'SE-2024-A' },
  { id: 't6', day: 'Friday',    timeSlot: '13:00 - 15:00', subjectCode: 'DS301', subjectTitle: 'Big Data Analytics',       room: 'Lab 201',        lecturer: 'Prof. Helen Vance', classCode: 'LEC-DS301-A', batchName: 'DS-2024-A' },
];

const initialAttendance: AttendanceRecord[] = [
  { id: 'a1', date: '2026-07-28', classCode: 'LEC-CS301-A', subjectTitle: 'Web Architecture',    batchName: 'SE-2023-A', totalStudents: 94, presentCount: 91, absentCount: 3,  lateCount: 2, aiAccuracy: '98.5%', markedBy: 'System (AI Camera)' },
  { id: 'a2', date: '2026-07-27', classCode: 'LAB-DS205-B', subjectTitle: 'Machine Learning Lab', batchName: 'DS-2024-A', totalStudents: 32, presentCount: 31, absentCount: 1,  lateCount: 0, aiAccuracy: '99.1%', markedBy: 'System (AI Camera)' },
  { id: 'a3', date: '2026-07-26', classCode: 'LEC-CY101-A', subjectTitle: 'Network Security',     batchName: 'CY-2025-A', totalStudents: 48, presentCount: 44, absentCount: 4,  lateCount: 1, aiAccuracy: '97.8%', markedBy: 'System (AI Camera)' },
  { id: 'a4', date: '2026-07-25', classCode: 'LEC-CS401-A', subjectTitle: 'Cloud Native',         batchName: 'SE-2022-A', totalStudents: 74, presentCount: 70, absentCount: 4,  lateCount: 3, aiAccuracy: '98.2%', markedBy: 'System (AI Camera)' },
];

const initialPracticals: PracticalExercise[] = [
  { id: 'p1', labCode: 'LAB-EX-01', title: 'RESTful API & JWT Auth Implementation',   subjectCode: 'CS301', subject: 'Web Architecture',    batchName: 'SE-2023-A', instructions: 'Build a complete REST API with JWT authentication using Node.js & Express.', dueDate: '2026-08-05', maxScore: 100, submissionsCount: 78, gradedCount: 45, status: 'Open' },
  { id: 'p2', labCode: 'LAB-EX-02', title: 'CNN Image Classifier in PyTorch',          subjectCode: 'DS205', subject: 'Machine Learning',    batchName: 'DS-2024-A', instructions: 'Implement a CNN model for multi-class image classification using PyTorch.', dueDate: '2026-08-10', maxScore: 100, submissionsCount: 24, gradedCount: 0,  status: 'Open' },
  { id: 'p3', labCode: 'LAB-EX-03', title: 'Network Vulnerability Assessment with Nmap', subjectCode: 'CY101', subject: 'Network Security', batchName: 'CY-2025-A', instructions: 'Conduct a comprehensive vulnerability scan using Nmap on the virtual lab environment.', dueDate: '2026-08-15', maxScore: 100, submissionsCount: 12, gradedCount: 0, status: 'Open' },
];

const initialAssignments: AssignmentItem[] = [
  { id: 'as1', title: 'Microservice Architecture Design Paper', subjectCode: 'CS301', subjectName: 'Web Systems Architecture', batchName: 'SE-2023-A', description: 'Write a comprehensive paper on microservice architecture patterns.', dueDate: '2026-08-15', totalMarks: 50, totalSubmissions: 88, totalGraded: 45, submissionType: 'File Upload', status: 'Grading' },
  { id: 'as2', title: 'Penetration Testing Report',             subjectCode: 'CY101', subjectName: 'Network Security',          batchName: 'CY-2025-A', description: 'Conduct a pen test on the lab environment and submit a detailed report.', dueDate: '2026-08-20', totalMarks: 100, totalSubmissions: 42, totalGraded: 0, submissionType: 'Both',        status: 'Active' },
  { id: 'as3', title: 'ML Model Performance Evaluation',        subjectCode: 'DS205', subjectName: 'Machine Learning',          batchName: 'DS-2024-A', description: 'Evaluate and compare 3 different ML algorithms on the provided dataset.', dueDate: '2026-08-25', totalMarks: 60, totalSubmissions: 18, totalGraded: 0, submissionType: 'Online Text',  status: 'Active' },
];

const initialResources: LearningResource[] = [
  { id: 'r1', title: 'Lecture 05: Microservices & Event Sourcing.pdf',  type: 'PDF Slide',     subjectCode: 'CS301', subjectName: 'Web Systems Architecture', uploadedBy: 'Dr. Robert Smith',  uploadedById: 'l1', fileSize: '4.2 MB', downloadsCount: 142, uploadDate: '2026-07-20', isPublic: true },
  { id: 'r2', title: 'Lab Guide 03: PyTorch Tensor Operations.pdf',      type: 'Lab Guide',     subjectCode: 'DS205', subjectName: 'Machine Learning',          uploadedBy: 'Prof. Helen Vance', uploadedById: 'l2', fileSize: '2.8 MB', downloadsCount: 98,  uploadDate: '2026-07-22', isPublic: true },
  { id: 'r3', title: 'Advanced Networking Concepts — Video Series',      type: 'Video Lecture', subjectCode: 'CY101', subjectName: 'Network Security',          uploadedBy: 'Ms. Clara Oswald',  uploadedById: 'l3', fileSize: '256 MB', downloadsCount: 67,  uploadDate: '2026-07-18', isPublic: true },
  { id: 'r4', title: 'Cloud Native Patterns — Source Code Examples',     type: 'Source Code',   subjectCode: 'CS401', subjectName: 'Cloud Native Computing',    uploadedBy: 'Dr. Robert Smith',  uploadedById: 'l1', fileSize: '1.1 MB', downloadsCount: 89,  uploadDate: '2026-07-25', isPublic: true },
];

const initialGrades: Grade[] = [
  { id: 'g1', studentId: 'st1', studentName: 'Alex Johnson', registrationNo: 'ETU/2023/001', subjectCode: 'CS301', subjectName: 'Web Systems Architecture', semester: 'Semester 1', academicYear: '2025/2026', assignmentScore: 45, practicalScore: 88, midtermScore: 72, finalScore: 80, totalScore: 79, grade: 'B+', gpa: 3.3, status: 'Confirmed' },
  { id: 'g2', studentId: 'st2', studentName: 'Maria Santos', registrationNo: 'ETU/2023/002', subjectCode: 'CS301', subjectName: 'Web Systems Architecture', semester: 'Semester 1', academicYear: '2025/2026', assignmentScore: 50, practicalScore: 95, midtermScore: 88, finalScore: 91, totalScore: 90, grade: 'A',  gpa: 4.0, status: 'Confirmed' },
  { id: 'g3', studentId: 'st3', studentName: 'Priya Nair',   registrationNo: 'ETU/2023/003', subjectCode: 'DS205', subjectName: 'Machine Learning',          semester: 'Semester 1', academicYear: '2025/2026', assignmentScore: 48, practicalScore: 92, midtermScore: 85, finalScore: 87, totalScore: 87, grade: 'A-', gpa: 3.7, status: 'Confirmed' },
];

const initialFeedback: FeedbackReport[] = [
  { id: 'fb1', type: 'Lecturer Feedback', subject: 'Web Systems Architecture', subjectCode: 'CS301', lecturerName: 'Dr. Robert Smith',  batchName: 'SE-2023-A', rating: 4, comment: 'The code walkthroughs are very helpful. Would appreciate more GraphQL examples.', isAnonymous: true,  date: '2026-07-25', status: 'Open' },
  { id: 'fb2', type: 'Lecturer Feedback', subject: 'Machine Learning',          subjectCode: 'DS205', lecturerName: 'Prof. Helen Vance', batchName: 'DS-2024-A', rating: 5, comment: 'Excellent teaching! Real-world dataset examples make it very engaging.', isAnonymous: false, date: '2026-07-23', status: 'Reviewed' },
  { id: 'fb3', type: 'Course Feedback',   subject: 'Network Security',           subjectCode: 'CY101', lecturerName: 'Ms. Clara Oswald',  batchName: 'CY-2025-A', rating: 3, comment: 'Course content is good but lab access hours need to be extended.', isAnonymous: true,  date: '2026-07-20', status: 'Open' },
];

const initialHarassmentReports: HarassmentReport[] = [
  { id: 'hr1', reportCode: 'HR-2026-001', category: 'Verbal Harassment', description: 'Reported incident of verbal harassment during lab session. Student felt targeted due to academic background.', reportedAgainst: 'Confidential', reportedAgainstRole: 'Student', isAnonymous: true, incidentDate: '2026-07-15', reportedDate: '2026-07-20', priority: 'High', status: 'Investigating', assignedTo: 'Dr. Sarah Miller (HR)' },
  { id: 'hr2', reportCode: 'HR-2026-002', category: 'Discrimination',    description: 'Student reported feeling discriminated against during assessment grading process.', reportedAgainst: 'Confidential', reportedAgainstRole: 'Lecturer', isAnonymous: false, reporterName: 'Confidential', incidentDate: '2026-07-10', reportedDate: '2026-07-12', priority: 'Medium', status: 'Under Review', assignedTo: 'Admin Team' },
];

const initialAnnouncements: AnnouncementItem[] = [
  { id: 'an1', title: 'End of Semester Capstone Project Exhibition 2026', content: 'The annual ECHO CLASS capstone exhibition will take place in the Main Auditorium on August 25, 2026. All final-year students must register by August 10.', category: 'Campus Wide', targetAudience: 'All', publishDate: '2026-07-28', expiryDate: '2026-08-26', author: 'Academic Directorate', authorRole: 'Admin', isPinned: true, isPublished: true },
  { id: 'an2', title: 'Scheduled AI Attendance System Maintenance',       content: 'AI cameras will undergo firmware upgrades this Saturday from 02:00 AM to 05:00 AM. Manual attendance must be taken during this window.', category: 'Emergency', targetAudience: 'Lecturers', publishDate: '2026-07-29', author: 'IT Support', authorRole: 'IT Admin', isPinned: true, isPublished: true },
  { id: 'an3', title: 'Mid-Semester Examination Schedule Released',       content: 'The mid-semester examination timetable for Semester 1 is now available. Please check the student portal for your individual schedule.', category: 'Exam', targetAudience: 'Students', publishDate: '2026-07-26', author: 'Examination Board', authorRole: 'Admin', isPinned: false, isPublished: true },
];

const initialNotifications: NotificationItem[] = [
  { id: 'n1', title: 'Security Alert: New Admin Sign-in', message: 'A new sign-in was registered from Chrome (Windows) at 09:42 AM.', time: '10 mins ago', read: false, type: 'Warning', category: 'Security' },
  { id: 'n2', title: 'New Course Registration',           message: 'Cybersecurity Diploma program approved for Fall 2026 intake.', time: '2 hours ago', read: false, type: 'Success', category: 'Academic' },
  { id: 'n3', title: 'Attendance Anomaly Detected',       message: 'Attendance below 60% threshold for 3 students in CY101.', time: '5 hours ago', read: true,  type: 'Warning', category: 'Attendance' },
  { id: 'n4', title: 'Assignment Submission Deadline',    message: 'CS301 assignment due in 24 hours — 6 students yet to submit.', time: '1 day ago', read: true, type: 'Info', category: 'Assignment' },
];

const getStored = <T>(key: string, seed: T): T => {
  try {
    const data = typeof window !== 'undefined' ? localStorage.getItem(key) : null;
    if (!data || data === 'undefined') {
      if (typeof window !== 'undefined') localStorage.setItem(key, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(data);
  } catch {
    if (typeof window !== 'undefined') localStorage.setItem(key, JSON.stringify(seed));
    return seed;
  }
};

const setStored = <T>(key: string, data: T) => {
  try {
    if (typeof window !== 'undefined') localStorage.setItem(key, JSON.stringify(data));
  } catch (err) {
    console.warn('Failed to save to localStorage:', err);
  }
};

export const adminDataService = {
  // Universities (Multi-Tenant Platform)
  getUniversities: (): University[]    => getStored('echo_universities', initialUniversities),
  saveUniversities: (d: University[])  => setStored('echo_universities', d),
  getUniversity: (): University => {
    const list = getStored('echo_universities', initialUniversities);
    return list[0] || initialUniversities[0];
  },
  saveUniversity: (d: University) => {
    const list = getStored('echo_universities', initialUniversities);
    const idx = list.findIndex(u => u.id === d.id);
    if (idx >= 0) list[idx] = d;
    else list.push(d);
    setStored('echo_universities', list);
  },

  // Faculties
  getFaculties: (): Faculty[]          => getStored('echo_faculties', initialFaculties),
  saveFaculties: (d: Faculty[])        => setStored('echo_faculties', d),

  // Departments
  getDepartments: (): Department[]     => getStored('echo_departments', initialDepartments),
  saveDepartments: (d: Department[])   => setStored('echo_departments', d),

  // Courses
  getCourses: (): CourseProgram[]      => getStored('echo_courses', initialCourses),
  saveCourses: (d: CourseProgram[])    => setStored('echo_courses', d),

  // Batches
  getBatches: (): Batch[]              => getStored('echo_batches', initialBatches),
  saveBatches: (d: Batch[])            => setStored('echo_batches', d),

  // Subjects
  getSubjects: (): SubjectModule[]     => getStored('echo_subjects', initialSubjects),
  saveSubjects: (d: SubjectModule[])   => setStored('echo_subjects', d),

  // Classes
  getClasses: (): ClassSession[]       => getStored('echo_classes', initialClasses),
  saveClasses: (d: ClassSession[])     => setStored('echo_classes', d),

  // Timetable
  getTimetable: (): TimetableSlot[]    => getStored('echo_timetable', initialTimetable),
  saveTimetable: (d: TimetableSlot[])  => setStored('echo_timetable', d),

  // Attendance
  getAttendance: (): AttendanceRecord[]  => getStored('echo_attendance', initialAttendance),
  saveAttendance: (d: AttendanceRecord[]) => setStored('echo_attendance', d),

  // Practicals
  getPracticals: (): PracticalExercise[]     => getStored('echo_practicals', initialPracticals),
  savePracticals: (d: PracticalExercise[])   => setStored('echo_practicals', d),

  // Assignments
  getAssignments: (): AssignmentItem[]       => getStored('echo_assignments', initialAssignments),
  saveAssignments: (d: AssignmentItem[])     => setStored('echo_assignments', d),

  // Resources
  getResources: (): LearningResource[]      => getStored('echo_resources', initialResources),
  saveResources: (d: LearningResource[])    => setStored('echo_resources', d),

  // Grades
  getGrades: (): Grade[]                    => getStored('echo_grades', initialGrades),
  saveGrades: (d: Grade[])                  => setStored('echo_grades', d),

  // Feedback
  getFeedback: (): FeedbackReport[]         => getStored('echo_feedback', initialFeedback),
  saveFeedback: (d: FeedbackReport[])       => setStored('echo_feedback', d),

  // Harassment Reports
  getHarassmentReports: (): HarassmentReport[]      => getStored('echo_harassment', initialHarassmentReports),
  saveHarassmentReports: (d: HarassmentReport[])    => setStored('echo_harassment', d),

  // Announcements
  getAnnouncements: (): AnnouncementItem[]   => getStored('echo_announcements', initialAnnouncements),
  saveAnnouncements: (d: AnnouncementItem[]) => setStored('echo_announcements', d),

  // Notifications
  getNotifications: (): NotificationItem[]   => getStored('echo_notifications', initialNotifications),
  saveNotifications: (d: NotificationItem[]) => setStored('echo_notifications', d),
};
