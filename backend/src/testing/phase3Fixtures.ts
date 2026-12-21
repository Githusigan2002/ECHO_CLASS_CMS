import mongoose from 'mongoose';
import Faculty from '../models/Faculty.js';
import Department from '../models/Department.js';
import Student from '../models/Student.js';
import User from '../models/User.js';
import { fixtureId } from './phase1Fixtures.js';
import { disposableTarget, requireDisposableMarker } from './disposableDatabase.js';

// Called only by the owned fixture server, never ordinary application startup.
export async function seedPhase3Fixtures() {
  await requireDisposableMarker(mongoose.connection, disposableTarget());
  const tenant = fixtureId(1000);
  const sourceUser = await User.collection.findOne({ _id: fixtureId(1401) });
  const sourceStudent = await Student.collection.findOne({ _id: fixtureId(1501) });
  if (!sourceUser || !sourceStudent) throw new Error('Synthetic baseline fixtures are required.');
  for (let n = 0; n < 127; n++) {
    await Faculty.collection.insertOne({ _id: fixtureId(50000 + n), universityId: tenant, name: `Paged faculty ${String(n).padStart(3, '0')}`, code: `PAGE-${n}`, createdAt: new Date('2026-10-28') });
    await User.collection.insertOne({ ...sourceUser, _id: fixtureId(51000 + n), name: `Paged Student ${String(n).padStart(3, '0')}`, firstName: 'Paged', lastName: `Student ${String(n).padStart(3, '0')}`, email: `paged-${n}@phase3.example.test`, username: `paged-${n}`, createdAt: new Date('2026-10-28') });
    await Student.collection.insertOne({ ...sourceStudent, _id: fixtureId(52000 + n), userId: fixtureId(51000 + n), studentId: `PAGED-${String(n).padStart(3, '0')}`, registrationNo: `PAGED-REG-${n}`, createdAt: new Date('2026-10-28') });
  }
  await Department.collection.insertOne({ _id: fixtureId(53000), universityId: tenant, name: 'Paged selected department', code: 'PAGED-SELECTED', facultyId: fixtureId(50126), createdAt: new Date('2026-10-28') });
}
