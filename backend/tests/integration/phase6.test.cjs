const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomBytes, createHash } = require('node:crypto');
let mongoose, fixture, models, server, base, tokens, clock = Date.parse('2026-10-30T12:00:00Z');
let task, submission, assignment, attachedFile;
const oid = number => fixture.fixtureId(number);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
async function request(route, token, method = 'GET', body, raw = false) {
  const response = await fetch(base + route, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': raw ? 'application/octet-stream' : 'application/json' } : {}) }, ...(body ? { body: raw ? new Uint8Array(body) : JSON.stringify(body) } : {}) });
  const bytes = Buffer.from(await response.arrayBuffer()); return { status: response.status, bytes, headers: response.headers, body: response.headers.get('content-type')?.includes('application/json') ? JSON.parse(bytes.toString()) : null };
}
async function patch(resource, row, body, actor = tokens.teacher) { return request(`/data/${resource}/${row._id}`, actor, 'PATCH', { expectedVersion: row.version || 0, ...body }); }
async function assessment(resource, row, body, actor = tokens.teacher) { return request(`/coursework/${resource}/${row._id}/assessment`, actor, 'POST', { expectedVersion: row.version || 0, ...body }); }
async function get(resource, id, actor = tokens.teacher) { const result = await request(`/data/${resource}/${id}`, actor); assert.equal(result.status, 200, JSON.stringify(result.body)); return result.body.data; }
async function upload(assignmentId, actor = tokens.student) {
  const bytes = Buffer.from('Phase 6 synthetic assessed coursework.\n');
  const intent = await request('/files/intents', actor, 'POST', { resource: 'assignment-submissions', assignmentId, name: 'phase6-work.txt', size: bytes.length, sha256: sha(bytes), requestKey: randomBytes(16).toString('hex') }); assert.equal(intent.status, 201, JSON.stringify(intent.body));
  const result = await request(`/files/${intent.body.data._id}/content`, actor, 'PUT', bytes, true); assert.equal(result.status, 200, JSON.stringify(result.body)); return result.body.data;
}
before(async () => {
  mongoose = (await import('mongoose')).default;
  const guard = await import('../../dist/testing/disposableDatabase.js'), target = guard.disposableTarget();
  await mongoose.connect(target.uri, { dbName: target.database, autoCreate: false, autoIndex: false }); await guard.requireDisposableMarker(mongoose.connection, target);
  fixture = await import('../../dist/testing/phase1Fixtures.js'); models = fixture.fixtureModels; await fixture.seedPhase1Fixtures();
  const app = (await import('../../dist/app.js')).createApp(); app.locals.academicNow = () => clock;
  server = app.listen(0, '127.0.0.1'); await once(server, 'listening'); base = `http://127.0.0.1:${server.address().port}/api`;
  tokens = {};
  for (const [role, name] of Object.entries({ teacher: 'lecturer1.a', otherTeacher: 'lecturer2.a', student: 'student1.a', peer: 'student2.a', wrongClass: 'student3.a', foreign: 'admin.b', admin: 'admin.a', platform: 'super' })) { const result = await request('/auth/login', null, 'POST', { identifier: `${name}@phase1.example.test`, password: fixture.FIXTURE_PASSWORD }); assert.equal(result.status, 200); tokens[role] = result.body.user.token; }
  const policy = { timeZone: 'Asia/Colombo', attendanceWindowHours: 24 }, preview = await request('/academic/setup/preview', tokens.admin, 'POST', policy);
  assert.equal(preview.status, 200); assert.equal((await request('/academic/setup/activate', tokens.admin, 'POST', { ...policy, fingerprint: preview.body.data.fingerprint })).status, 200);
});
after(async () => { if (server) await new Promise(resolve => server.close(resolve)); await mongoose?.disconnect(); });

test('M09 queue indexes rehearse additive apply, audit-failure repair, no-op and pre-use rollback', async () => {
  const core = require('../../scripts/phase6-index-core.cjs'), { snapshot, digest } = require('../../scripts/phase2-deployment-core.cjs'), db = mongoose.connection.db;
  for (const index of core.indexes) await db.collection(index.collection).dropIndex(index.name);
  const academicBefore = (await snapshot(db)).filter(row => !['auditevents', core.JOURNAL].includes(row.name));
  const Collection = db.collection('auditevents').constructor, originalInsert = Collection.prototype.insertOne;
  Collection.prototype.insertOne = function (...args) { if (this.collectionName === 'auditevents') throw new Error('Synthetic M09 audit failure'); return originalInsert.apply(this, args); };
  try { await assert.rejects(core.apply(db, await core.inspect(db)), /Synthetic M09 audit failure/); } finally { Collection.prototype.insertOne = originalInsert; }
  await assert.rejects(core.inspect(db), /Partial/); await core.rollback(db);
  assert.equal(digest((await snapshot(db)).filter(row => !['auditevents', core.JOURNAL].includes(row.name))), digest(academicBefore));
  assert.equal((await core.apply(db, await core.inspect(db))).noOp, false);
  const beforeNoOp = await snapshot(db); assert.equal((await core.apply(db, await core.inspect(db))).noOp, true); assert.equal(digest(await snapshot(db)), digest(beforeNoOp));
  const explain = await db.collection('assignmentsubmissions').find({ universityId: oid(1000), assignmentId: oid(1800), status: 'submitted' }).sort({ _id: 1 }).hint('phase6_assignment_assessment_queue').explain('executionStats');
  assert.ok(JSON.stringify(explain.queryPlanner.winningPlan).includes('IXSCAN')); assert.equal(explain.executionStats.totalDocsExamined, 1);
});

test('new coursework starts as a draft, validates maximum/date and cannot publish implicitly', async () => {
  const baseTask = { title: 'Phase 6 practical', classId: String(oid(1011)), subjectId: String(oid(1021)), totalMarks: 40, dueDate: '2026-10-30T12:01:00Z', instructions: 'Explain the result.' };
  for (const invalid of [{ totalMarks: 0 }, { totalMarks: -1 }, { totalMarks: null }, { totalMarks: '40' }, { dueDate: 'not-a-date' }, { dueDate: '2026-02-31' }, { dueDate: 100 }, { title: '  ' }, { status: 'published' }]) assert.equal((await request('/data/practicals', tokens.teacher, 'POST', { ...baseTask, ...invalid })).status, 400, JSON.stringify(invalid));
  const result = await request('/data/practicals', tokens.teacher, 'POST', { ...baseTask, lecturerId: String(oid(1202)) }); assert.equal(result.status, 201, JSON.stringify(result.body)); task = result.body.data; assert.equal(task.status, 'draft'); assert.equal(task.lecturerId, String(oid(1201)));
});

test('draft work is hidden and draft, foreign, wrong-class and unassigned task submissions are denied', async () => {
  assert.equal((await request(`/data/practicals/${task._id}`, tokens.student)).status, 403);
  assert.equal((await request('/data/practical-submissions', tokens.student, 'POST', { practicalExerciseId: task._id, submissionText: 'A response' })).status, 403);
  assert.equal((await patch('practicals', task, { status: 'published' }, tokens.otherTeacher)).status, 403);
  const published = await patch('practicals', task, { status: 'published' }); assert.equal(published.status, 200); task = published.body.data;
  for (const actor of [tokens.foreign, tokens.wrongClass, tokens.platform]) assert.equal((await request('/data/practical-submissions', actor, 'POST', { practicalExerciseId: task._id, submissionText: 'A response' })).status, 403);
  const staleTask = await models.PracticalExercise.create({ universityId: oid(1000), lecturerId: oid(1202), subjectId: oid(1021), classId: oid(1011), title: 'Unassigned task', dueDate: new Date('2099-01-01'), totalMarks: 20, status: 'published' });
  assert.equal((await request('/data/practical-submissions', tokens.student, 'POST', { practicalExerciseId: String(staleTask._id), submissionText: 'A response' })).status, 403);
});

test('empty work is rejected and server derives actor, tenant, timestamp and zero-boundary late state', async () => {
  for (const submissionText of ['', '  ', null, 4]) assert.equal((await request('/data/practical-submissions', tokens.student, 'POST', { practicalExerciseId: task._id, submissionText })).status, 400);
  clock = Date.parse('2026-10-30T12:01:00Z');
  const result = await request('/data/practical-submissions', tokens.student, 'POST', { practicalExerciseId: task._id, submissionText: 'My actual response', studentId: String(oid(1502)), universityId: String(oid(2000)), marks: 40, status: 'graded', submittedAt: '2000-01-01' });
  assert.equal(result.status, 201, JSON.stringify(result.body)); submission = result.body.data;
  assert.equal(submission.studentId, String(oid(1501))); assert.equal(submission.universityId, String(oid(1000))); assert.equal(submission.status, 'submitted'); assert.equal(submission.marks, undefined); assert.equal(submission.submittedAt, new Date(clock).toISOString());
});

test('initial duplicate and concurrent replacement requests cannot silently overwrite current work', async () => {
  assert.equal((await request('/data/practical-submissions', tokens.student, 'POST', { practicalExerciseId: task._id, submissionText: 'Duplicate' })).status, 409);
  clock++;
  const results = await Promise.all(['First replacement', 'Second replacement'].map(submissionText => patch('practical-submissions', submission, { submissionText }, tokens.student)));
  assert.deepEqual(results.map(row => row.status).sort(), [200, 409]); submission = results.find(row => row.status === 200).body.data; assert.equal(submission.status, 'late');
  assert.equal(await models.PracticalSubmission.countDocuments({ practicalExerciseId: task._id, studentId: oid(1501) }), 1);
  const initial = await request('/data/practicals', tokens.teacher, 'POST', { title: 'Concurrent initial submission', classId: String(oid(1011)), subjectId: String(oid(1021)), dueDate: '2099-01-01', totalMarks: 10 }); assert.equal(initial.status, 201);
  const published = await patch('practicals', initial.body.data, { status: 'published' }); assert.equal(published.status, 200);
  const initialRace = await Promise.all(['First initial', 'Second initial'].map(submissionText => request('/data/practical-submissions', tokens.peer, 'POST', { practicalExerciseId: published.body.data._id, submissionText })));
  assert.deepEqual(initialRace.map(row => row.status).sort(), [201, 409]);
});

test('published target and maximum are retained after submission; closing and reopening are explicit', async () => {
  assert.equal((await patch('practicals', task, { totalMarks: 50 })).status, 409);
  assert.equal((await patch('practicals', task, { status: 'draft' })).status, 409);
  const closed = await patch('practicals', task, { status: 'closed' }); assert.equal(closed.status, 200); task = closed.body.data;
  assert.equal((await patch('practical-submissions', submission, { submissionText: 'Closed replacement' }, tokens.student)).status, 403);
  const reopened = await patch('practicals', task, { status: 'published' }); assert.equal(reopened.status, 200); task = reopened.body.data;
  assert.equal((await request(`/data/practicals/${task._id}`, tokens.teacher, 'DELETE', { expectedVersion: task.version })).status, 409);
});

test('negative, missing, non-finite and over-maximum assessment marks are rejected, including generic bypasses', async () => {
  for (const marks of [-1, null, 41, '20', NaN, Infinity]) assert.equal((await assessment('practical-submissions', submission, { action: 'draft', marks })).status, 400);
  assert.equal((await patch('practical-submissions', submission, { marks: 10, status: 'graded' })).status, 409);
  assert.equal((await assessment('practical-submissions', submission, { action: 'release' })).status, 400);
  assert.equal((await assessment('practical-submissions', submission, { action: 'release', marks: 20 })).status, 400);
  assert.equal((await assessment('practical-submissions', submission, { action: 'draft', marks: 10 }, tokens.student)).status, 403);
  for (const resource of ['constructor', '__proto__', 'harassment-reports']) assert.equal((await assessment(resource, submission, { action: 'draft', marks: 10 })).status, 403);
  const corrupt = await models.PracticalSubmission.create({ universityId: oid(1000), practicalExerciseId: task._id, studentId: oid(2501), submissionText: 'Corrupt cross-tenant fixture', status: 'submitted' });
  try { assert.equal((await assessment('practical-submissions', { _id: String(corrupt._id), version: 0 }, { action: 'draft', marks: 10 })).status, 403); } finally { await models.PracticalSubmission.deleteOne({ _id: corrupt._id }); }
});

test('draft assessment locks replacement but stays private in details, lists, reports and summaries', async () => {
  const result = await assessment('practical-submissions', submission, { action: 'draft', marks: 0, feedback: 'Private draft feedback' }); assert.equal(result.status, 200, JSON.stringify(result.body)); submission = result.body.data;
  const own = await get('practical-submissions', submission._id, tokens.student); assert.equal(own.marks, undefined); assert.equal(own.feedback, undefined); assert.equal(own.draftAssessment, undefined); assert.equal(own.assessmentHistory, undefined); assert.equal(own.submissionLocked, true);
  assert.equal((await patch('practical-submissions', submission, { submissionText: 'After assessment' }, tokens.student)).status, 409);
  assert.equal((await request(`/data/practical-submissions?marks=0`, tokens.student)).status, 400);
  const report = await request('/coursework/reports/assessments', tokens.student); assert.equal(report.status, 200); assert.equal(report.body.data.find(row => row.recordId === submission._id).marks, null); assert.ok(!JSON.stringify(report.body).includes('Private draft feedback'));
  assert.equal((await request(`/data/practical-submissions/${submission._id}`, tokens.peer)).status, 403);
});

test('explicit release persists a genuine zero and student sees only released mark and feedback', async () => {
  const result = await assessment('practical-submissions', submission, { action: 'release' }); assert.equal(result.status, 200); submission = result.body.data;
  assert.equal(submission.status, 'graded'); const own = await get('practical-submissions', submission._id, tokens.student); assert.equal(own.marks, 0); assert.equal(own.feedback, 'Private draft feedback'); assert.equal(own.draftAssessment, undefined); assert.equal(own.assessmentHistory, undefined);
});

test('released correction requires a reason and leaves the prior result visible until release', async () => {
  assert.equal((await assessment('practical-submissions', submission, { action: 'draft', marks: 30 })).status, 400);
  const result = await assessment('practical-submissions', submission, { action: 'draft', marks: 30, feedback: 'Correction draft', reason: 'Rechecked the submitted response' }); assert.equal(result.status, 200); submission = result.body.data;
  assert.equal((await get('practical-submissions', submission._id, tokens.student)).marks, 0);
  const released = await assessment('practical-submissions', submission, { action: 'release' }); assert.equal(released.status, 200); submission = released.body.data;
  assert.equal((await get('practical-submissions', submission._id, tokens.student)).marks, 30);
  const last = submission.assessmentHistory.at(-1); assert.equal(last.actorUserId, String(oid(1101))); assert.equal(last.previousResult.marks, 0); assert.match(last.reason, /Rechecked/);
});

test('stale and concurrent assessment edits conflict; audit failure rolls the entire mutation back', async () => {
  assert.equal((await assessment('practical-submissions', { ...submission, version: 0 }, { action: 'draft', marks: 20, reason: 'Stale correction' })).status, 409);
  const results = await Promise.all([20, 25].map(marks => assessment('practical-submissions', submission, { action: 'draft', marks, reason: 'Concurrent review' })));
  assert.deepEqual(results.map(row => row.status).sort(), [200, 409]); submission = results.find(row => row.status === 200).body.data;
  const before = await models.PracticalSubmission.findById(submission._id).lean(), save = models.AuditEvent.prototype.save;
  models.AuditEvent.prototype.save = function (...args) { if (this.action === 'practical-submissions.corrected') throw new Error('Synthetic assessment audit failure'); return save.apply(this, args); };
  try { assert.equal((await assessment('practical-submissions', submission, { action: 'release' })).status, 500); } finally { models.AuditEvent.prototype.save = save; }
  assert.deepEqual(await models.PracticalSubmission.findById(submission._id).lean(), before);
  await assert.rejects(require('../../scripts/phase6-index-core.cjs').rollback(mongoose.connection.db), /already in use/);
});

test('assessment queue is task-scoped, paginated and denied to peers, foreign tenants and unassigned lecturers', async () => {
  const result = await request(`/coursework/practicals/${task._id}/submissions?limit=1`, tokens.teacher); assert.equal(result.status, 200); assert.equal(result.body.pagination.total, 1); assert.equal(result.body.data[0].studentName, 'Same Student 1'); assert.equal(result.body.task.totalMarks, 40);
  for (const actor of [tokens.student, tokens.foreign, tokens.otherTeacher, tokens.platform]) assert.equal((await request(`/coursework/practicals/${task._id}/submissions`, actor)).status, 403);
});

test('real private assignment attachment binds once and assessment uses the exact scanned bytes', async () => {
  const created = await request('/data/assignments', tokens.teacher, 'POST', { title: 'Phase 6 file assignment', classId: String(oid(1011)), subjectId: String(oid(1021)), dueDate: '2099-01-01', totalMarks: 10 }); assert.equal(created.status, 201); assignment = created.body.data;
  assert.equal((await upload(assignment._id).catch(() => ({ status: 'denied' }))).status, 'denied');
  const published = await patch('assignments', assignment, { status: 'published' }); assert.equal(published.status, 200); assignment = published.body.data;
  attachedFile = await upload(assignment._id);
  const submitted = await request('/data/assignment-submissions', tokens.student, 'POST', { assignmentId: assignment._id, fileIds: [attachedFile._id] }); assert.equal(submitted.status, 201, JSON.stringify(submitted.body));
  const content = await request(`/files/${attachedFile._id}/content`, tokens.teacher); assert.equal(content.status, 200); assert.equal(sha(content.bytes), sha(Buffer.from('Phase 6 synthetic assessed coursework.\n')));
  const result = await assessment('assignment-submissions', submitted.body.data, { action: 'draft', marks: 10 }); assert.equal(result.status, 200);
  assert.equal((await request('/files/intents', tokens.student, 'POST', { resource: 'assignment-submissions', recordId: submitted.body.data._id, name: 'later.txt', size: 1, sha256: sha(Buffer.from('x')), requestKey: randomBytes(16).toString('hex') })).status, 409);
});

test('subject grades remain separate, release explicitly and cannot be forged by task grading', async () => {
  const grade = await get('grades', oid(1702)); assert.equal(grade.status, 'draft'); assert.equal(grade.marks, 75);
  assert.equal((await request(`/data/grades/${grade._id}`, tokens.peer)).status, 403);
  const drafted = await assessment('grades', grade, { action: 'draft', marks: 88, grade: 'Manual A', feedback: 'Subject result' }); assert.equal(drafted.status, 200);
  const released = await assessment('grades', drafted.body.data, { action: 'release' }); assert.equal(released.status, 200); assert.equal((await get('grades', grade._id, tokens.peer)).marks, 88);
  assert.equal((await get('practical-submissions', submission._id)).marks, 30);
  assert.equal((await patch('grades', released.body.data, { marks: 20 })).status, 409);
  assert.equal((await assessment('grades', released.body.data, { action: 'draft', marks: 101, reason: 'Out of range correction' })).status, 400);
});

test('administrator assessment requires an oversight reason and foreign/platform access stays denied', async () => {
  const grade = await get('grades', oid(1701));
  assert.equal((await assessment('grades', grade, { action: 'draft', marks: 80 }, tokens.admin)).status, 400);
  const corrected = await assessment('grades', grade, { action: 'draft', marks: 80, reason: 'Approved academic oversight review' }, tokens.admin); assert.equal(corrected.status, 200);
  for (const actor of [tokens.foreign, tokens.platform, tokens.otherTeacher]) assert.equal((await assessment('grades', corrected.body.data, { action: 'release', reason: 'Foreign approval attempt' }, actor)).status, 403);
});

test('reports calculate full-scope totals across pages and CSV excludes draft marks and private fields', async () => {
  const first = await request('/coursework/reports/grades?limit=1', tokens.admin), second = await request('/coursework/reports/grades?limit=1&page=2', tokens.admin);
  assert.equal(first.status, 200); assert.equal(first.body.pagination.total, 4); assert.equal(first.body.summary.releasedMarks, 4); assert.equal(first.body.summary.averageMark, (75 + 88 + 75 + 75) / 4); assert.equal(second.body.summary.averageMark, first.body.summary.averageMark); assert.notEqual(first.body.data[0].recordId, second.body.data[0].recordId);
  const csv = await request('/coursework/reports/grades/export?limit=1', tokens.admin); assert.equal(csv.status, 200); assert.equal(csv.headers.get('cache-control'), 'no-store'); assert.equal(csv.bytes.toString().trim().split('\r\n').length, 5);
  for (const secret of ['draftAssessment', 'assessmentHistory', 'guardian', 'feedback', 'objectKey', 'evidence']) assert.ok(!csv.bytes.toString().includes(secret));
  assert.ok(!csv.bytes.toString().includes('80')); // Unreleased correction draft.
  assert.equal((await request('/coursework/reports/grades', tokens.platform)).status, 403); assert.equal((await request('/coursework/reports/harassment-reports', tokens.admin)).status, 403);
  const foreign = await request('/coursework/reports/grades', tokens.foreign); assert.equal(foreign.status, 200); assert.equal(foreign.body.pagination.total, 4); assert.ok(foreign.body.data.every(row => !first.body.data.some(own => own.recordId === row.recordId)));
});

test('report filters are strict and CSV formula injection is neutralized in real persisted names', async () => {
  for (const suffix of ['?subjectId[ne]=x', '?limit=0', '?studentId=bad', '?from=2026-10-31&to=2026-10-01', '?from=2020-01-01&to=2026-10-01', '?secret=anything']) assert.equal((await request('/coursework/reports/grades' + suffix, tokens.admin)).status, 400);
  await models.User.updateOne({ _id: oid(1401) }, { $set: { firstName: '=HYPERLINK("https://example.test")', lastName: 'Formula fixture' } });
  const csv = await request('/coursework/reports/grades/export', tokens.admin); assert.match(csv.bytes.toString(), /"'=HYPERLINK/);
});

test('invalid historical marks are retained in BSON, hidden from metrics and flagged for review', async () => {
  await models.Grade.collection.updateOne({ _id: oid(1703) }, { $set: { marks: -90 } });
  const read = await get('grades', oid(1703), tokens.wrongClass); assert.equal(read.marks, undefined); assert.equal(read.resultUnavailable, true);
  const report = await request('/coursework/reports/grades', tokens.admin); assert.equal(report.body.summary.needsReview, 1); assert.equal(report.body.summary.releasedMarks, 3); assert.equal((await models.Grade.collection.findOne({ _id: oid(1703) })).marks, -90);
  const dashboard = await request('/data/summary?resources=grades', tokens.wrongClass); assert.equal(dashboard.status, 200); assert.equal(dashboard.body.data.grades.averageMark, null); assert.equal(dashboard.body.data.grades.preview[0].marks, undefined);
});

test('held-session attendance report preserves the Phase 4 denominator and missing-mark rules', async () => {
  const allocations = await models.TeachingAllocation.findOne({ universityId: oid(1000), lecturerId: oid(1201) }).lean();
  const session = await models.TeachingSession.create({ universityId: oid(1000), allocationId: allocations._id, classId: oid(1011), subjectId: oid(1021), lecturerId: oid(1201), startsAt: new Date('2026-10-30T09:00Z'), endsAt: new Date('2026-10-30T10:00Z'), timeZone: 'Asia/Colombo', status: 'held', rosterObservedAt: new Date(), createdByUserId: oid(1050), roster: [{ studentId: oid(1501), code: 'STU1', name: 'Student one' }, { studentId: oid(1502), code: 'STU2', name: 'Student two' }] });
  await models.SessionAttendance.create({ universityId: oid(1000), sessionId: session._id, studentId: oid(1501), status: 'present' });
  let report = await request('/coursework/reports/attendance', tokens.teacher); assert.equal(report.status, 200); assert.equal(report.body.summary.unmarked, 1); assert.equal(report.body.summary.percentage, null);
  await models.SessionAttendance.create({ universityId: oid(1000), sessionId: session._id, studentId: oid(1502), status: 'excused' });
  report = await request('/coursework/reports/attendance', tokens.teacher); assert.equal(report.body.summary.denominator, 1); assert.equal(report.body.summary.percentage, 100); assert.equal(report.body.summary.legacyIncluded, false);
  const student = await request('/coursework/reports/attendance', tokens.student); assert.equal(student.body.pagination.total, 1); assert.equal(student.body.data[0].studentId, String(oid(1501)));
});
