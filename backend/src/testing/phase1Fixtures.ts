import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import University from '../models/University.js';
import User from '../models/User.js';
import Faculty from '../models/Faculty.js';
import Department from '../models/Department.js';
import Course from '../models/Course.js';
import Batch from '../models/Batch.js';
import AcademicClass from '../models/AcademicClass.js';
import Subject from '../models/Subject.js';
import Lecturer from '../models/Lecturer.js';
import Student from '../models/Student.js';
import Timetable from '../models/Timetable.js';
import Attendance from '../models/Attendance.js';
import Assignment from '../models/Assignment.js';
import AssignmentSubmission from '../models/AssignmentSubmission.js';
import PracticalExercise from '../models/PracticalExercise.js';
import PracticalSubmission from '../models/PracticalSubmission.js';
import LearningResource from '../models/LearningResource.js';
import Grade from '../models/Grade.js';
import Feedback from '../models/Feedback.js';
import HarassmentReport from '../models/HarassmentReport.js';
import Announcement from '../models/Announcement.js';
import Notification from '../models/Notification.js';
import SystemConfig from '../models/SystemConfig.js';
import AuditEvent from '../models/AuditEvent.js';
import PrivateFile from '../models/PrivateFile.js';
import CaseHandlerGrant from '../models/CaseHandlerGrant.js';
import CommunicationEvent from '../models/CommunicationEvent.js';
import { FeedbackPeriod, AnonymousFeedbackResponse, FeedbackEligibility } from '../models/AnonymousFeedback.js';
import { phase4Models } from '../services/teachingSetup.js';
import { disposableTarget, requireDisposableMarker } from './disposableDatabase.js';

export const FIXTURE_PASSWORD = 'Phase1-Only-Test-Password!';
export const fixtureId = (value: number) => new mongoose.Types.ObjectId(value.toString(16).padStart(24, '0'));
export const fixtureUser = (tenant: number, role: string) => `${role}.${tenant === 1 ? 'a' : 'b'}@phase1.example.test`;
type FixtureModel = mongoose.Model<Record<string, unknown>>;
export const fixtureModels = { University, User, Faculty, Department, Course, Batch, AcademicClass, Subject, Lecturer, Student, Timetable, Attendance, Assignment, AssignmentSubmission, PracticalExercise, PracticalSubmission, LearningResource, Grade, Feedback, HarassmentReport, Announcement, Notification, SystemConfig, AuditEvent, PrivateFile, CaseHandlerGrant, CommunicationEvent, FeedbackPeriod, AnonymousFeedbackResponse, FeedbackEligibility, ...phase4Models };

// Synthetic IDs are stable across reruns. Every write is insert-only and scoped
// to the checked owner database; unrelated records and edited fixtures survive.
export async function seedPhase1Fixtures(): Promise<void> {
  const target = disposableTarget();
  await requireDisposableMarker(mongoose.connection, target);
  const password = await bcrypt.hash(FIXTURE_PASSWORD, 12);
  const rows: Array<{ model: FixtureModel; data: Record<string, unknown> }> = [];
  const add = (model: unknown, data: Record<string, unknown>) => rows.push({ model: model as FixtureModel, data });
  add(User, { _id: fixtureId(1), firstName: 'Platform', lastName: 'Operator', email: 'super@phase1.example.test', password, role: 'super_admin', universityId: null, status: 'active' });
  add(SystemConfig, { _id: fixtureId(2), key: 'global', isMaintenanceMode: false });
  for (const tenant of [1, 2]) {
    const id = (offset: number) => fixtureId(tenant * 1000 + offset);
    const scope = { universityId: id(0) };
    add(University, { _id: id(0), name: `Phase 1 University ${tenant === 1 ? 'A' : 'B'}`, code: `PHASE1-${tenant}`, email: `office.${tenant}@phase1.example.test`, status: 'active', country: 'Test fixture' });
    add(Faculty, { ...scope, _id: id(1), name: 'Computing', code: 'COMP' });
    add(Department, { ...scope, _id: id(2), facultyId: id(1), name: 'Software', code: 'SE' });
    add(Course, { ...scope, _id: id(3), departmentId: id(2), name: 'Software Engineering', code: 'BENG', durationYears: 4 });
    add(Batch, { ...scope, _id: id(4), courseId: id(3), name: '2026 Intake', academicYear: '2026/2027' });
    for (const section of [1, 2]) {
      add(AcademicClass, { ...scope, _id: id(10 + section), batchId: id(4), name: `Section ${section}`, semester: 1 });
      add(Subject, { ...scope, _id: id(20 + section), courseId: id(3), name: `Subject ${section}`, code: `SUB${section}`, semester: 1, credits: 3 });
      add(User, { ...scope, _id: id(100 + section), firstName: 'Test', lastName: `Lecturer ${section}`, email: fixtureUser(tenant, `lecturer${section}`), password, role: 'lecturer', status: 'active' });
      add(Lecturer, { ...scope, _id: id(200 + section), userId: id(100 + section), departmentId: id(2), lecturerId: `LEC${section}`, status: 'active' });
      add(Timetable, { ...scope, _id: id(300 + section), classId: id(10 + section), subjectId: id(20 + section), lecturerId: id(200 + section), day: 'Monday', startTime: '09:00', endTime: '10:00', room: `Room ${section}` });
    }
    add(User, { ...scope, _id: id(50), firstName: 'Tenant', lastName: 'Administrator', email: fixtureUser(tenant, 'admin'), password, role: 'university_admin', status: 'active' });
    add(User, { ...scope, _id: id(51), firstName: 'Inactive', lastName: 'Account', email: fixtureUser(tenant, 'inactive'), password, role: 'student', status: 'inactive' });
    for (const number of [1, 2, 3, 4]) {
      const section = number <= 2 ? 1 : 2;
      add(User, { ...scope, _id: id(400 + number), firstName: 'Same', lastName: `Student ${number}`, email: fixtureUser(tenant, `student${number}`), password, role: 'student', status: 'active' });
      // Registration numbers are populated to preserve the existing schema/index.
      // Fixing the known optional-number index defect belongs to Phase 2/M01.
      add(Student, { ...scope, _id: id(500 + number), userId: id(400 + number), departmentId: id(2), courseId: id(3), batchId: id(4), classId: id(10 + section), studentId: `STU${number}`, registrationNo: `REG${number}`, status: 'active', enrollmentDate: new Date('2026-10-01T00:00:00Z') });
      add(Attendance, { ...scope, _id: id(600 + number), studentId: id(500 + number), subjectId: id(20 + section), lecturerId: id(200 + section), date: new Date('2026-10-26T00:00:00Z'), status: number % 2 ? 'present' : 'absent' });
      add(Grade, { ...scope, _id: id(700 + number), studentId: id(500 + number), subjectId: id(20 + section), marks: 75, grade: 'B', status: number === 2 ? 'draft' : 'published' });
    }
    add(Assignment, { ...scope, _id: id(800), subjectId: id(21), classId: id(11), lecturerId: id(201), title: 'Published fixture assignment', description: 'Synthetic coursework', dueDate: new Date('2099-01-01T00:00:00Z'), totalMarks: 100, status: 'published' });
    add(Assignment, { ...scope, _id: id(801), subjectId: id(21), classId: id(11), lecturerId: id(201), title: 'Draft fixture assignment', totalMarks: 100, status: 'draft' });
    add(PracticalExercise, { ...scope, _id: id(802), subjectId: id(21), classId: id(11), lecturerId: id(201), title: 'Fixture practical', dueDate: new Date('2099-01-01T00:00:00Z'), totalMarks: 100, status: 'published' });
    add(AssignmentSubmission, { ...scope, _id: id(803), assignmentId: id(800), studentId: id(501), fileUrl: 'https://example.test/synthetic-work.pdf', status: 'submitted', submittedAt: new Date('2026-10-26T00:00:00Z') });
    add(PracticalSubmission, { ...scope, _id: id(804), practicalExerciseId: id(802), studentId: id(501), submissionText: 'Synthetic practical response', status: 'submitted' });
    add(LearningResource, { ...scope, _id: id(805), subjectId: id(21), classId: id(11), lecturerId: id(201), title: 'Fixture resource', resourceType: 'link', externalUrl: 'https://example.test/lesson', isPublished: true });
    add(Feedback, { ...scope, _id: id(806), subjectId: id(21), classId: id(11), lecturerId: id(201), rating: 4, isAnonymous: true, submittedByUserId: null, comments: 'Synthetic feedback' });
    add(HarassmentReport, { ...scope, _id: id(807), reportedByUserId: id(401), category: 'other', subject: 'Synthetic test concern', description: 'Fixture only. No real case data.', status: 'submitted', adminNotes: 'Synthetic internal notes' });
    add(Announcement, { ...scope, _id: id(808), createdByUserId: id(50), title: 'Fixture announcement', message: 'Synthetic notice', targetRoles: ['all'], publishedAt: new Date('2020-01-01T00:00:00Z') });
    add(Notification, { ...scope, _id: id(809), userId: id(401), title: 'Fixture notification', message: 'Synthetic notification', isRead: false });
  }
  add(University, { _id: fixtureId(3000), name: 'Suspended fixture university', code: 'PHASE1-SUSPENDED', email: 'suspended@phase1.example.test', status: 'suspended' });
  add(User, { _id: fixtureId(3050), universityId: fixtureId(3000), firstName: 'Suspended', lastName: 'Administrator', email: 'admin.suspended@phase1.example.test', password, role: 'university_admin', status: 'active' });
  // Create only the application's existing indexes, on the claimed test DB.
  for (const model of Object.values(fixtureModels)) {
    await model.createCollection();
    await model.createIndexes();
  }
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      for (const { model, data } of rows) {
        const document = new model({ createdAt: new Date('2026-10-26T00:00:00Z'), updatedAt: new Date('2026-10-26T00:00:00Z'), ...data });
        await document.validate();
        // Store schema defaults/casting as well as explicitly supplied values.
        // Direct collection upserts otherwise bypass defaults and timestamps.
        const values = document.toObject({ virtuals: false });
        await model.collection.updateOne({ _id: data._id as mongoose.Types.ObjectId }, { $setOnInsert: values }, { upsert: true, session });
      }
    });
  } finally { await session.endSession(); }
}
