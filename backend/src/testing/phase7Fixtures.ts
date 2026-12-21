import mongoose from 'mongoose';
import { disposableTarget, requireDisposableMarker } from './disposableDatabase.js';
import { fixtureId } from './phase1Fixtures.js';
import User from '../models/User.js';
import Student from '../models/Student.js';
// Called only by the owner-authenticated synthetic fixture server, never startup.
export async function seedPhase7Cohort() {
  await requireDisposableMarker(mongoose.connection, disposableTarget());
  const template = await User.findById(fixtureId(1401)).select('+password').lean();
  if (!template) throw new Error('Synthetic student template is required.');
  for (const number of [5, 6, 7]) {
    const userId = fixtureId(71000 + number), universityId = fixtureId(1000);
    await User.collection.updateOne({ _id: userId }, { $setOnInsert: { universityId, role: 'student', status: 'active', sessionVersion: 0, firstName: 'Feedback', lastName: `Student ${number}`, email: `feedback${number}.a@phase1.example.test`, password: template.password } }, { upsert: true });
    await Student.collection.updateOne({ _id: fixtureId(72000 + number) }, { $setOnInsert: { universityId, userId, departmentId: fixtureId(1002), courseId: fixtureId(1003), batchId: fixtureId(1004), classId: fixtureId(1011), studentId: `P7-FB-${number}`, registrationNo: `P7-FB-REG-${number}`, status: 'active' } }, { upsert: true });
  }
}
