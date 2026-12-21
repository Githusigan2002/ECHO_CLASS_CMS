const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
let mongoose, fixture, models, db, server, base, admin, teacher, peerTeacher, student, peer, foreign, platform, allocation, clock;
const epoch = Date.parse('2026-11-02T07:00:00Z');
before(async () => {
  mongoose = (await import('mongoose')).default;
  const guard = await import('../../dist/testing/disposableDatabase.js'), target = guard.disposableTarget();
  await mongoose.connect(target.uri, { dbName: target.database, autoCreate: false, autoIndex: false });
  await guard.requireDisposableMarker(mongoose.connection, target);
  fixture = await import('../../dist/testing/phase1Fixtures.js'); models = fixture.fixtureModels;
  await fixture.seedPhase1Fixtures(); db = mongoose.connection.db;
  const app = (await import('../../dist/app.js')).createApp(); clock = epoch; app.locals.academicNow = () => clock;
  server = app.listen(0, '127.0.0.1'); await once(server, 'listening'); base = `http://127.0.0.1:${server.address().port}/api`;
  [admin, teacher, peerTeacher, student, peer, foreign, platform] = await Promise.all(['admin.a', 'lecturer1.a', 'lecturer2.a', 'student1.a', 'student2.a', 'admin.b', 'super'].map(async name => {
    const result = await request('/auth/login', null, 'POST', { identifier: `${name}@phase1.example.test`, password: fixture.FIXTURE_PASSWORD }); assert.equal(result.status, 200); return result.body.user.token;
  }));
});
after(async () => { if (server) await new Promise(resolve => server.close(resolve)); if (mongoose) await mongoose.disconnect(); });
const oid = n => fixture.fixtureId(n);
const request = async (path, token, method = 'GET', body) => { const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }); return { status: response.status, body: await response.json() }; };
const setupBody = { timeZone: 'Asia/Colombo', attendanceWindowHours: 24 };
const lesson = async (startsAt, endsAt, extra = {}) => {
  const result = await request('/academic/sessions', teacher, 'POST', { allocationId: String(allocation._id), startsAt, endsAt, ...extra });
  assert.equal(result.status, 201, JSON.stringify(result.body)); return result.body.data;
};
const held = async row => {
  clock = Math.max(clock, Date.parse(row.endsAt));
  const result = await request(`/academic/sessions/${row._id}/state`, teacher, 'PATCH', { status: 'held', reason: 'Teaching session actually held.', expectedVersion: row.version });
  assert.equal(result.status, 200, JSON.stringify(result.body));
  return (await request(`/academic/sessions/${row._id}/roster`, teacher)).body.data;
};
const entries = (roster, status = 'present') => roster.members.map(member => ({ studentId: member.studentId, status, remarks: '' }));
const save = (roster, token, list = entries(roster), extra = {}) => request(`/academic/sessions/${roster.session._id}/roster`, token, 'PUT', { expectedVersion: roster.session.version, entries: list, ...extra });

test('M06 timetable index deployment preserves raw BSON, rehearses rollback, and reruns without changes', async () => {
  const core = require('../../scripts/phase4-index-core.cjs');
  await models.Timetable.collection.dropIndex('legacy_timetable_slot_unique');
  await models.Timetable.collection.createIndex({ universityId: 1, classId: 1, day: 1, startTime: 1 }, { name: 'universityId_1_classId_1_day_1_startTime_1', unique: true });
  const plan = await core.inspect(db), before = await core.snapshot(db);
  if (process.env.TEST_PHASE4_BACKUP_REHEARSAL === '1') {
    const path = require('node:path'), fs = require('node:fs');
    const { createProtectedDirectory } = require('../../scripts/private-directory.cjs');
    const deployment = require('../../scripts/phase4-deployment.cjs');
    const native = require('../../scripts/phase2-deployment-core.cjs');
    const guard = await import('../../dist/testing/disposableDatabase.js');
    const directory = path.resolve(__dirname, '../../.private/phase4-rehearsal', new Date().toISOString().replace(/[:.]/g, '-') + '-' + require('node:crypto').randomBytes(4).toString('hex'));
    createProtectedDirectory(directory);
    const source = await native.snapshot(db, [guard.TEST_MARKER_COLLECTION]);
    const archive = await deployment.backup(directory, process.env.TEST_MONGODB_URI, process.env.TEST_DB_NAME, guard.TEST_MARKER_COLLECTION);
    const proof = await deployment.rehearse(directory, archive.archive, process.env.TEST_DB_NAME, source);
    assert.equal(proof.restoredBsonOptionsIndexesMatch, true); assert.equal(proof.preActivationRollbackVerified, true);
    assert.deepEqual(await native.snapshot(db, [guard.TEST_MARKER_COLLECTION]), source);
    fs.writeFileSync(path.resolve(__dirname, '../../../docs/phase4/migration-rehearsal-result.json'), JSON.stringify({ status: 'PASS', scope: 'owned synthetic database only', archiveSha256: archive.sha256, ...proof }, null, 2));
  }
  assert.ok(plan.oldIndexName); assert.equal(plan.alreadyApplied, false);
  assert.equal((await core.apply(db, plan)).noOp, false);
  assert.deepEqual(await core.snapshot(db), before);
  assert.equal((await core.apply(db, plan)).noOp, true);
  await core.rollback(db, plan); assert.deepEqual(await core.snapshot(db), before);
  assert.equal((await core.inspect(db)).alreadyApplied, false);
  await core.apply(db, plan);
});

test('reviewed setup is tenant-admin only, records current evidence, is idempotent and preserves legacy attendance BSON', async () => {
  const before = await db.collection('attendances').find({}).sort({ _id: 1 }).toArray();
  assert.equal((await request('/academic/policy', admin)).body.data.enabled, false);
  for (const token of [teacher, student, foreign, platform]) {
    const result = await request('/academic/setup/activate', token, 'POST', { ...setupBody, fingerprint: 'not-reviewed' });
    assert.ok([403, 409].includes(result.status));
  }
  const preview = await request('/academic/setup/preview', admin, 'POST', setupBody);
  assert.equal(preview.status, 200, JSON.stringify(preview.body)); assert.equal(preview.body.data.issues.length, 0); assert.equal(preview.body.data.allocationCount, 2);
  const approved = { ...setupBody, fingerprint: preview.body.data.fingerprint };
  assert.equal((await request('/academic/setup/activate', admin, 'POST', { ...approved, fingerprint: 'changed' })).status, 409);
  const result = await request('/academic/setup/activate', admin, 'POST', approved); assert.equal(result.status, 200, JSON.stringify(result.body));
  const audits = await models.AuditEvent.countDocuments();
  assert.equal((await request('/academic/setup/activate', admin, 'POST', approved)).body.data.noOp, true);
  assert.equal(await models.AuditEvent.countDocuments(), audits);
  assert.deepEqual(await db.collection('attendances').find({}).sort({ _id: 1 }).toArray(), before);
  allocation = await models.TeachingAllocation.findOne({ universityId: oid(1000), lecturerId: oid(1201), subjectId: oid(1021) }).lean();
  assert.equal(allocation.validFrom.getTime(), epoch); assert.equal(allocation.source, 'reviewed-current-timetable');
});

test('setup preview detects corrupt mappings/time clashes and refuses activation without partial allocations', async () => {
  const original = await models.Timetable.collection.findOne({ _id: oid(2301) });
  await models.Timetable.collection.updateOne({ _id: oid(2301) }, { $set: { subjectId: oid(1021) } });
  try {
    const preview = await request('/academic/setup/preview', foreign, 'POST', setupBody);
    assert.ok(preview.body.data.issues.length > 0);
    assert.equal((await request('/academic/setup/activate', foreign, 'POST', { ...setupBody, fingerprint: preview.body.data.fingerprint })).status, 409);
    assert.equal(await models.TeachingAllocation.countDocuments({ universityId: oid(2000) }), 0);
  } finally { await models.Timetable.collection.replaceOne({ _id: oid(2301) }, original); }
});

test('allocations enforce tenant/full hierarchy, validity and duplicate overlap without inventing academic terms', async () => {
  const values = { classId: String(oid(1011)), subjectId: String(oid(1021)), lecturerId: String(oid(1201)), validFrom: new Date(epoch).toISOString() };
  assert.equal((await request('/academic/allocations', teacher, 'POST', values)).status, 403);
  assert.equal((await request('/academic/allocations', admin, 'POST', values)).status, 409);
  assert.equal((await request('/academic/allocations', admin, 'POST', { ...values, lecturerId: String(oid(2201)) })).status, 403);
  assert.equal((await request('/academic/allocations', admin, 'POST', { ...values, validUntil: new Date(epoch - 1).toISOString() })).status, 400);
  assert.equal((await request('/academic/allocations?lecturerId=' + oid(1201), teacher)).body.data.length, 1);
  assert.equal((await request('/academic/allocations', student)).status, 403);
});

test('timezone conversion rejects nonexistent/ambiguous DST times and accepts explicit ordinary offsets', async () => {
  const time = await import('../../dist/services/academicTime.js');
  assert.equal(time.wallInstant('2026-11-03', '14:00', 'Asia/Colombo').toISOString(), '2026-11-03T08:30:00.000Z');
  assert.throws(() => time.wallInstant('2026-03-08', '02:30', 'America/New_York'), /ambiguous|does not exist/);
  assert.throws(() => time.wallInstant('2026-11-01', '01:30', 'America/New_York'), /ambiguous|does not exist/);
  assert.throws(() => time.validTimeZone('not/a/zone'));
  assert.throws(() => time.instant('2026-11-03T14:00', 'startsAt'));
  assert.throws(() => time.weeklyOccurrences({ day: 'Tuesday', startTime: '25:00', endTime: '26:00', validFrom: '2026-11-03', validUntil: '2026-11-04', timeZone: 'UTC' }));
});

test('weekly schedules reject invalid ranges and concurrent overlaps, permit adjacency and disjoint date ranges', async () => {
  const row = { allocationId: String(allocation._id), day: 'Tuesday', startTime: '14:00', endTime: '15:00', room: ' RACE ROOM ', validFrom: '2026-11-03', validUntil: '2026-11-03' };
  for (const change of [{ day: 'Yesterday' }, { endTime: '13:00' }, { validUntil: '2026-10-01' }]) assert.equal((await request('/academic/timetables', admin, 'POST', { ...row, ...change })).status, 400);
  const results = await Promise.all([request('/academic/timetables', admin, 'POST', row), request('/academic/timetables', admin, 'POST', { ...row, startTime: '14:30', endTime: '15:30', room: 'race room' })]);
  assert.deepEqual(results.map(result => result.status).sort(), [201, 409]);
  const created = results.find(result => result.status === 201).body.data;
  const end = created.endTime;
  const adjacent = await request('/academic/timetables', admin, 'POST', { ...row, startTime: end, endTime: end === '15:00' ? '16:00' : '16:30' });
  assert.equal(adjacent.status, 201, JSON.stringify(adjacent.body));
  const disjoint = await request('/academic/timetables', admin, 'POST', { ...row, validFrom: '2026-11-10', validUntil: '2026-11-10' });
  assert.equal(disjoint.status, 201, JSON.stringify(disjoint.body));
});

test('room and lecturer collisions include other classes and serialize against explicit teaching sessions', async () => {
  clock = epoch;
  const first = await lesson('2026-11-04T08:00:00Z', '2026-11-04T09:00:00Z', { room: ' Shared room ' });
  const other = await models.TeachingAllocation.findOne({ universityId: oid(1000), lecturerId: oid(1202) }).lean();
  const result = await request('/academic/sessions', admin, 'POST', { allocationId: String(other._id), startsAt: '2026-11-04T08:30:00Z', endsAt: '2026-11-04T09:30:00Z', room: 'shared ROOM' });
  assert.equal(result.status, 409);
  const swaps = await request('/academic/sessions', peerTeacher, 'POST', { allocationId: String(allocation._id), startsAt: '2026-11-04T10:00:00Z', endsAt: '2026-11-04T11:00:00Z' });
  assert.equal(swaps.status, 403);
  assert.equal((await request('/academic/sessions', teacher, 'POST', { allocationId: String(allocation._id), startsAt: '2026-11-04T08:30:00Z', endsAt: '2026-11-04T09:30:00Z' })).status, 409);
  assert.ok(first._id);
});

test('one weekly occurrence materializes once; the source row is not double-counted as a conflicting booking', async () => {
  clock = epoch;
  const template = (await request('/data/timetables?day=Tuesday&limit=100', admin)).body.data.find(row => row.validFrom === '2026-11-03');
  const created = await request('/academic/sessions', teacher, 'POST', { timetableId: template._id, date: '2026-11-03' });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal((await request('/academic/sessions', teacher, 'POST', { timetableId: template._id, date: '2026-11-03' })).status, 409);
  assert.equal((await request(`/academic/timetables/${template._id}`, admin, 'PATCH', { expectedVersion: template.version, allocationId: String(allocation._id), day: template.day, startTime: template.startTime, endTime: template.endTime, validFrom: template.validFrom, validUntil: template.validUntil })).status, 409);
});

test('two same-subject sessions on one date have independent attendance and a per-student/session unique index', async () => {
  clock = epoch;
  const a = await lesson('2026-11-05T08:00:00Z', '2026-11-05T09:00:00Z');
  const b = await lesson('2026-11-05T09:00:00Z', '2026-11-05T10:00:00Z');
  const ra = await held(a), rb = await held(b);
  assert.equal((await save(ra, teacher)).status, 200);
  assert.equal((await save(rb, teacher, entries(rb, 'late'))).status, 200);
  assert.equal(await models.SessionAttendance.countDocuments({ studentId: oid(1501) }), 2);
  await assert.rejects(models.SessionAttendance.create({ universityId: oid(1000), sessionId: a._id, studentId: oid(1501), status: 'absent' }), error => error.code === 11000);
});

test('future/unconfirmed/cancelled sessions cannot accept attendance; held status is an explicit audited fact', async () => {
  clock = epoch;
  const row = await lesson('2026-11-06T08:00:00Z', '2026-11-06T09:00:00Z');
  let roster = (await request(`/academic/sessions/${row._id}/roster`, teacher)).body.data;
  assert.equal((await save(roster, teacher)).status, 409);
  assert.equal((await request(`/academic/sessions/${row._id}/state`, teacher, 'PATCH', { status: 'held', reason: 'Too early', expectedVersion: row.version })).status, 409);
  assert.equal((await request(`/academic/sessions/${row._id}/state`, teacher, 'PATCH', { status: 'cancelled', reason: 'Class cancelled', expectedVersion: row.version })).status, 200);
  clock = Date.parse(row.endsAt);
  roster = (await request(`/academic/sessions/${row._id}/roster`, teacher)).body.data;
  assert.equal((await save(roster, teacher)).status, 409);
});

test('rosters require every explicit status exactly once and reject tenant/actor/peer injection without partial saves', async () => {
  clock = epoch;
  const row = await lesson('2026-11-07T08:00:00Z', '2026-11-07T09:00:00Z'), roster = await held(row);
  const good = entries(roster);
  for (const list of [good.slice(1), [good[0], good[0]], good.map((entry, n) => n ? entry : { ...entry, studentId: String(oid(2501)) }), good.map((entry, n) => n ? entry : { ...entry, status: 'invented' }), good.map((entry, n) => n ? entry : { ...entry, actorUserId: String(oid(2050)) })]) assert.equal((await save(roster, teacher, list)).status, 400);
  assert.equal(await models.SessionAttendance.countDocuments({ sessionId: row._id }), 0);
  for (const token of [peerTeacher, foreign, platform, student]) assert.equal((await save(roster, token, good)).status, 403);
  assert.equal((await save(roster, teacher, good)).status, 200);
  assert.equal((await save(roster, teacher, good)).status, 409, 'Stale retries do not overwrite a saved roster');
});

test('concurrent roster saves have one winner and atomic audit/revision persistence', async () => {
  clock = epoch;
  const row = await lesson('2026-11-08T08:00:00Z', '2026-11-08T09:00:00Z'), roster = await held(row);
  const results = await Promise.all([save(roster, teacher, entries(roster, 'present')), save(roster, teacher, entries(roster, 'absent'))]);
  assert.deepEqual(results.map(result => result.status).sort(), [200, 409]);
  assert.equal(await models.SessionAttendance.countDocuments({ sessionId: row._id }), roster.members.length);
  assert.equal(await models.AttendanceRevision.countDocuments({ sessionId: row._id }), roster.members.length);
});

test('an injected revision/audit failure rolls back all roster rows, session version and history', async () => {
  clock = epoch;
  const row = await lesson('2026-11-09T08:00:00Z', '2026-11-09T09:00:00Z'), roster = await held(row);
  for (const model of [models.AttendanceRevision, models.AuditEvent]) {
    const target = model === models.AttendanceRevision ? model.collection : model.prototype;
    const method = model === models.AttendanceRevision ? 'insertMany' : 'save';
    const saveMethod = target[method];
    target[method] = async function () { throw new Error('PRIVATE_PHASE4_FAILURE'); };
    try {
      const result = await save(roster, teacher);
      assert.equal(result.status, 500); assert.ok(!JSON.stringify(result).includes('PRIVATE_PHASE4'));
      assert.equal(await models.SessionAttendance.countDocuments({ sessionId: row._id }), 0);
      assert.equal(await models.AttendanceRevision.countDocuments({ sessionId: row._id }), 0);
      assert.equal((await models.TeachingSession.findById(row._id).lean()).version, roster.session.version);
    } finally { target[method] = saveMethod; }
  }
});

test('cutoffs freeze at held confirmation; only reasoned admin corrections can amend a closed roster', async () => {
  clock = epoch;
  const row = await lesson('2026-11-11T08:00:00Z', '2026-11-11T09:00:00Z'), roster = await held(row);
  assert.equal((await save(roster, teacher)).status, 200);
  const fresh = (await request(`/academic/sessions/${row._id}/roster`, teacher)).body.data;
  clock = Date.parse(row.endsAt) + 25 * 3600000;
  assert.equal((await request('/academic/policy', admin, 'PATCH', { attendanceWindowHours: 168 })).status, 200);
  assert.equal((await save(fresh, teacher, entries(fresh, 'absent'), { reason: 'After cutoff' })).status, 409);
  assert.equal((await save(fresh, admin, entries(fresh, 'excused'))).status, 400);
  assert.equal((await save(fresh, admin, entries(fresh, 'excused'), { reason: 'Approved documented absence correction.' })).status, 200);
  const history = await request(`/academic/sessions/${row._id}/history`, admin);
  assert.ok(history.body.data.some(event => event.previousStatus === 'present' && event.status === 'excused' && event.reason.includes('Approved')));
  await assert.rejects(models.AttendanceRevision.updateOne({ sessionId: row._id }, { $set: { reason: 'erase' } }), /append-only/);
  assert.equal((await request('/academic/policy', admin, 'PATCH', { attendanceWindowHours: 24 })).status, 200);
});

test('class transfers update only future rosters, retain started snapshots and record observed placement evidence', async () => {
  clock = epoch;
  const past = await lesson('2026-11-12T08:00:00Z', '2026-11-12T09:00:00Z');
  const future = await lesson('2026-11-13T08:00:00Z', '2026-11-13T09:00:00Z');
  clock = Date.parse(past.endsAt);
  const change = { classId: String(oid(1012)), placementReason: 'Observed administrator class transfer.' };
  const missingReason = await request(`/people/students/${oid(1502)}`, admin, 'PATCH', { classId: change.classId });
  assert.equal(missingReason.status, 400);
  assert.equal((await request(`/people/students/${oid(1502)}`, admin, 'PATCH', change)).status, 200);
  const [old, next, profile] = await Promise.all([models.TeachingSession.findById(past._id).lean(), models.TeachingSession.findById(future._id).lean(), models.Student.findById(oid(1502)).lean()]);
  assert.ok(old.roster.some(row => String(row.studentId) === String(oid(1502))));
  assert.ok(!next.roster.some(row => String(row.studentId) === String(oid(1502))));
  assert.ok(next.version > future.version); assert.equal(profile.placementHistory.at(-1).observedAt.getTime(), clock);
  assert.equal(String(profile.placementHistory.at(-1).previousClassId), String(oid(1011)));
  assert.equal((await request(`/academic/sessions/${past._id}/roster`, peer)).status, 200, 'A transferred learner retains their own snapshotted session');
});

test('student views show only own rows/history; percentages use held session membership and exclude excused/legacy/cancelled records', async () => {
  const summary = await request('/academic/attendance/summary', student);
  assert.equal(summary.status, 200); assert.equal(summary.body.data.legacyRecords, 1); assert.equal(summary.body.data.legacyIncluded, false);
  assert.ok(summary.body.data.unmarked > 0); assert.equal(summary.body.data.percentage, null, 'Incomplete marking never produces a misleading percentage');
  const rosterSession = await models.TeachingSession.findOne({ universityId: oid(1000), attendanceSavedAt: { $exists: true } }).lean();
  const mine = await request(`/academic/sessions/${rosterSession._id}/roster`, student);
  assert.equal(mine.body.data.members.length, 1); assert.equal(String(mine.body.data.members[0].studentId), String(oid(1501)));
  const history = await request(`/academic/sessions/${rosterSession._id}/history?studentId=${oid(1502)}`, student);
  assert.equal(history.body.data.length, 0);
  assert.equal((await request(`/academic/sessions/${rosterSession._id}/roster`, foreign)).status, 403);
  assert.equal((await request('/academic/attendance/summary', teacher)).status, 403);
});

test('complete student percentages exclude cancelled/excused sessions and preserve unknown legacy denominators', async () => {
  clock = epoch;
  const result = await request('/people/students', admin, 'POST', { firstName: 'New', lastName: 'Percentage', email: 'percentage@phase4.example.test', password: 'Phase4-Initial-Password!', studentId: 'P4-PERCENT', departmentId: String(oid(1002)), courseId: String(oid(1003)), batchId: String(oid(1004)), classId: String(oid(1011)) });
  assert.equal(result.status, 201, JSON.stringify(result.body));
  const login = await request('/auth/login', null, 'POST', { identifier: 'percentage@phase4.example.test', password: 'Phase4-Initial-Password!' });
  const token = login.body.user.token;
  const a = await lesson('2026-11-21T08:00:00Z', '2026-11-21T09:00:00Z');
  const b = await lesson('2026-11-21T09:00:00Z', '2026-11-21T10:00:00Z');
  const cancelled = await lesson('2026-11-21T10:00:00Z', '2026-11-21T11:00:00Z');
  const ra = await held(a), rb = await held(b);
  assert.equal((await save(ra, teacher)).status, 200);
  assert.equal((await save(rb, teacher, entries(rb, 'excused'))).status, 200);
  assert.equal((await request(`/academic/sessions/${cancelled._id}/state`, teacher, 'PATCH', { status: 'cancelled', reason: 'Not held', expectedVersion: cancelled.version })).status, 200);
  const summary = (await request('/academic/attendance/summary', token)).body.data;
  assert.equal(summary.heldSessions, 2); assert.equal(summary.excused, 1); assert.equal(summary.denominator, 1); assert.equal(summary.attended, 1); assert.equal(summary.percentage, 100); assert.equal(summary.legacyRecords, 0);
  const corrected = (await request(`/academic/sessions/${a._id}/roster`, admin)).body.data.session;
  assert.equal((await request(`/academic/sessions/${a._id}/state`, teacher, 'PATCH', { status: 'cancelled', reason: 'Teacher cannot cancel held history.', expectedVersion: corrected.version })).status, 403);
  assert.equal((await request(`/academic/sessions/${a._id}/state`, admin, 'PATCH', { status: 'cancelled', reason: 'Administrative cancellation after review.', expectedVersion: corrected.version })).status, 200);
  const after = (await request('/academic/attendance/summary', token)).body.data;
  assert.equal(after.heldSessions, 1); assert.equal(after.denominator, 0); assert.equal(after.percentage, null);
  assert.ok(await models.SessionAttendance.countDocuments({ sessionId: a._id }), 'Cancellation retains attendance rows and correction history');
});

test('overnight sessions cannot bypass a next-day legacy booking and missing offsets/dates fail', async () => {
  clock = epoch;
  assert.equal((await request('/academic/sessions', teacher, 'POST', { allocationId: String(allocation._id), startsAt: '2026-11-08T18:00:00Z', endsAt: '2026-11-09T05:00:00Z' })).status, 409);
  assert.equal((await request('/academic/sessions', teacher, 'POST', { allocationId: String(allocation._id), startsAt: '2026-11-03T14:00', endsAt: '2026-11-03T15:00' })).status, 400);
});

test('old attendance writers and generic timetable routes cannot bypass session/scheduling validation', async () => {
  assert.equal((await request('/data/attendance', teacher, 'POST', { studentId: String(oid(1501)), subjectId: String(oid(1021)), date: '2026-11-03', status: 'present' })).status, 409);
  assert.equal((await request(`/data/attendance/${oid(1601)}`, admin, 'PATCH', { status: 'absent' })).status, 409);
  assert.equal((await request(`/data/attendance/${oid(1601)}`, admin, 'DELETE')).status, 409);
  assert.equal((await request('/data/timetables', admin, 'POST', { classId: String(oid(1011)), subjectId: String(oid(1021)), lecturerId: String(oid(1201)), day: 'Tomorrow', startTime: '09:00', endTime: '08:00' })).status, 400);
  assert.equal(await models.Attendance.countDocuments(), 8);
});

test('current allocation validity and academic lecturer status govern access while historical session ownership stays narrow', async () => {
  clock = epoch;
  const created = await request('/academic/allocations', admin, 'POST', { classId: String(oid(1012)), subjectId: String(oid(1021)), lecturerId: String(oid(1202)), validFrom: '2026-11-23T00:00:00Z', validUntil: '2026-11-24T00:00:00Z' });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  clock = Date.parse('2026-11-22T12:00:00Z');
  assert.ok(!(await request('/data/subjects', peerTeacher)).body.data.some(row => String(row._id) === String(oid(1021))));
  clock = Date.parse('2026-11-23T12:00:00Z');
  assert.ok((await request('/data/subjects', peerTeacher)).body.data.some(row => String(row._id) === String(oid(1021))));
  await models.Lecturer.collection.updateOne({ _id: oid(1202) }, { $set: { status: 'on_leave' } });
  assert.equal((await request('/data/subjects', peerTeacher)).body.data.length, 0);
  await models.Lecturer.collection.updateOne({ _id: oid(1202) }, { $set: { status: 'active' } });
  clock = Date.parse('2026-11-24T12:00:00Z');
  assert.ok(!(await request('/data/subjects', peerTeacher)).body.data.some(row => String(row._id) === String(oid(1021))));
});

test('removing a weekly row does not revoke durable teaching; explicit revocation cancels future work and preserves own historical reads', async () => {
  clock = epoch;
  await models.Timetable.collection.deleteOne({ _id: oid(1301) });
  assert.equal((await request('/data/assignments', teacher)).body.data.length, 2);
  const options = await request('/data/options/subjects', teacher); assert.ok(options.body.data.some(row => String(row._id) === String(oid(1021))));
  const past = await models.TeachingSession.findOne({ universityId: oid(1000), lecturerId: oid(1201), status: 'held' }).lean();
  const future = await lesson('2026-11-20T08:00:00Z', '2026-11-20T09:00:00Z');
  assert.equal((await request(`/academic/allocations/${allocation._id}/revoke`, admin, 'POST', { reason: 'Teaching responsibility explicitly ended.' })).status, 200);
  assert.equal((await request('/data/assignments', teacher)).body.data.length, 0);
  assert.equal((await request(`/academic/sessions/${past._id}/roster`, teacher)).status, 200);
  assert.equal((await models.TeachingSession.findById(future._id).lean()).status, 'cancelled');
  const old = (await request(`/academic/sessions/${past._id}/roster`, teacher)).body.data;
  clock = Date.parse(past.endsAt);
  assert.equal((await save(old, teacher, entries(old), { reason: 'Revoked teacher cannot amend history.' })).status, 403);
});

test('operator activation uses migration provenance, rolls back audit failure, and reruns without writes', async () => {
  const { previewTeachingSetup, activateReviewedTeaching } = await import('../../dist/services/teachingSetup.js');
  const native = require('../../scripts/phase2-deployment-core.cjs');
  const universityId = oid(2000), preview = await previewTeachingSetup(universityId, 'Asia/Colombo', 24);
  assert.equal(preview.issues.length, 0);
  const values = { timeZone: preview.timeZone, attendanceWindowHours: 24, fingerprint: preview.fingerprint };
  const before = await native.snapshot(db), saveAudit = models.AuditEvent.prototype.save;
  models.AuditEvent.prototype.save = function (...args) {
    if (this.actorKind === 'migration') throw new Error('Operator audit fault');
    return saveAudit.apply(this, args);
  };
  try { await assert.rejects(activateReviewedTeaching(universityId, values, { kind: 'migration' }, new Date(epoch)), /Operator audit fault/); }
  finally { models.AuditEvent.prototype.save = saveAudit; }
  assert.deepEqual(await native.snapshot(db), before, 'No partial allocations, policy, lock or audit may persist');
  const result = await activateReviewedTeaching(universityId, values, { kind: 'migration' }, new Date(epoch));
  assert.equal(result.noOp, false); assert.equal(result.allocations, preview.allocationCount);
  const allocations = await models.TeachingAllocation.find({ universityId }).lean();
  assert.ok(allocations.length > 0);
  assert.ok(allocations.every(row => row.createdByKind === 'migration' && row.createdByUserId === null && row.validFrom.getTime() === epoch));
  assert.ok(await models.AuditEvent.findOne({ universityId, action: 'teaching_policy.enabled', actorKind: 'migration', actorUserId: null }));
  const applied = await native.snapshot(db);
  assert.equal((await activateReviewedTeaching(universityId, values, { kind: 'migration' })).noOp, true);
  assert.deepEqual(await native.snapshot(db), applied);
  assert.equal(before.find(row => row.name === 'attendances').bsonSha256, applied.find(row => row.name === 'attendances').bsonSha256);
});
