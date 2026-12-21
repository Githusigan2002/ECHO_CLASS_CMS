import mongoose from 'mongoose';
import User from '../models/User.js';
import Student from '../models/Student.js';
import { fixtureId } from './phase1Fixtures.js';
import { disposableTarget, requireDisposableMarker } from './disposableDatabase.js';

// A separate class-2 identity keeps file journeys independent of the earlier
// authenticator-enrollment and password-recovery browser journeys.
export async function seedPhase5Fixtures() {
  await requireDisposableMarker(mongoose.connection, disposableTarget());
  const sourceUser = await User.collection.findOne({ _id: fixtureId(1404) });
  const sourceStudent = await Student.collection.findOne({ _id: fixtureId(1504) });
  if (!sourceUser || !sourceStudent) throw new Error('Owned synthetic base fixtures are required.');
  await User.collection.updateOne({ _id: fixtureId(65000) }, { $setOnInsert: { ...sourceUser, _id: fixtureId(65000), firstName: 'File', lastName: 'Fixture', name: 'File Fixture', email: 'files.a@phase1.example.test', username: 'files.a' } }, { upsert: true });
  await Student.collection.updateOne({ _id: fixtureId(65001) }, { $setOnInsert: { ...sourceStudent, _id: fixtureId(65001), userId: fixtureId(65000), studentId: 'PHASE5-FILE-STUDENT', registrationNo: 'PHASE5-FILE-REG' } }, { upsert: true });
}
