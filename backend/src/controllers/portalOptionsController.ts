import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import Student from '../models/Student.js';
import Lecturer from '../models/Lecturer.js';
import User from '../models/User.js';
import { teachingRows } from '../services/teachingPolicy.js';
import Faculty from '../models/Faculty.js';
import Department from '../models/Department.js';
import Course from '../models/Course.js';
import Batch from '../models/Batch.js';
import AcademicClass from '../models/AcademicClass.js';
import Subject from '../models/Subject.js';

// Small, named dropdown records. Never expose full people profiles to learners.
export async function portalOptions(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) { res.status(401).json({ success: false, message: 'Authentication is required.' }); return; }
  if (req.user.role !== 'super_admin' && !req.user.universityId) { res.status(403).json({ success: false, message: 'A university account is required.' }); return; }
  const tenant = { universityId: req.user!.universityId };
  const role = req.user!.role;
  if (!['university_admin', 'lecturer', 'student'].includes(role)) {
    res.status(403).json({ success: false, message: 'A university account is required.' }); return;
  }
  const admin = role === 'university_admin';
  const student = role === 'student' ? await Student.findOne({ ...tenant, userId: req.user!.id }).lean() : null;
  const lecturer = role === 'lecturer' ? await Lecturer.findOne({ ...tenant, userId: req.user!.id }).lean() : null;
  if ((role === 'student' && (!student || !student.classId)) || (role === 'lecturer' && !lecturer)) {
    res.status(403).json({ success: false, message: 'Your academic profile is not linked. Contact your university administrator.' }); return;
  }
  const sessions = admin ? [] : await teachingRows(req, student ? { classId: student.classId } : { lecturerId: lecturer?._id ?? null });
  const classIds = student ? [student.classId] : sessions.map(s => s.classId);
  const subjectIds = sessions.map(s => s.subjectId);
  const lecturerIds = student ? sessions.map(s => s.lecturerId) : [lecturer?._id ?? null];
  const [faculties, departments, programmes, batches, classes, subjects, students, lecturers, users] = await Promise.all([
    admin ? Faculty.find(tenant).select('name code').lean() : [],
    admin ? Department.find(tenant).select('name code facultyId').lean() : [],
    admin ? Course.find(tenant).select('name code departmentId').lean() : [],
    admin ? Batch.find(tenant).select('name courseId').lean() : [],
    AcademicClass.find({ ...tenant, ...(!admin ? { _id: { $in: classIds } } : {}) }).select('name batchId semester').lean(),
    Subject.find({ ...tenant, ...(!admin ? { _id: { $in: subjectIds } } : {}) }).select('name code courseId').lean(),
    role === 'student' ? [] : Student.find({ ...tenant, ...(!admin ? { classId: { $in: classIds } } : {}) }).select('studentId userId classId').populate({ path: 'userId', select: 'firstName lastName', match: { ...tenant, role: 'student' } }).lean(),
    Lecturer.find({ ...tenant, ...(!admin ? { _id: { $in: lecturerIds } } : {}) }).select('lecturerId userId departmentId').populate({ path: 'userId', select: 'firstName lastName', match: { ...tenant, role: 'lecturer' } }).lean(),
    admin ? User.find(tenant).select('firstName lastName email').lean() : [],
  ]);
  const people = (records: typeof students | typeof lecturers) => records.map(record => {
    const user = record.userId as unknown as { firstName?: string; lastName?: string } | null;
    return { ...record, userId: undefined, name: [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Unnamed account' };
  });
  res.json({ success: true, data: { sessions, faculties, departments, programmes, batches, classes, subjects, students: people(students), lecturers: people(lecturers), users: users.map(user => ({ _id: user._id, name: `${user.firstName} ${user.lastName}`, email: user.email })) } });
}
