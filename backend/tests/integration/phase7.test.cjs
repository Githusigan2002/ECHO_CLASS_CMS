const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
let mongoose, fixture, models, server, base, tokens, communications, app;
let clock = Date.parse('2026-10-31T12:00:00Z'), feedbackPeriod, cohortTokens, caseRow;
const oid = number => fixture.fixtureId(number);
async function request(route, token, method = 'GET', body) {
  const response = await fetch(base + route, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const content = await response.text();
  return { status: response.status, body: response.headers.get('content-type')?.includes('application/json') ? JSON.parse(content) : { message: content } };
}
const notice = changes => ({ title: 'Phase 7 notice', message: 'Synthetic audience check', targetRoles: ['student'], publishedAt: '2020-01-01T00:00:00Z', ...changes });
async function draft(resource) {
  const created = await request(`/data/${resource}`, tokens.teacher, 'POST', {
    title: 'Phase 7 publication', classId: String(oid(1011)), subjectId: String(oid(1021)),
    ...(resource === 'resources' ? { resourceType: 'link', externalUrl: 'https://example.test/phase7', isPublished: false } : { totalMarks: 100, dueDate: '2099-01-01' }),
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(await models.CommunicationEvent.countDocuments({ resourceId: created.body.data._id }), 0);
  return created.body.data;
}
async function publish(resource) {
  const created = await draft(resource);
  const published = await request(`/data/${resource}/${created._id}`, tokens.teacher, 'PATCH', {
    expectedVersion: created.version, ...(resource === 'resources' ? { isPublished: true } : { status: 'published' }),
  });
  assert.equal(published.status, 200, JSON.stringify(published.body));
  return published.body.data;
}
before(async () => {
  mongoose = (await import('mongoose')).default;
  const guard = await import('../../dist/testing/disposableDatabase.js'), target = guard.disposableTarget();
  await mongoose.connect(target.uri, { dbName: target.database, autoCreate: false, autoIndex: false }); await guard.requireDisposableMarker(mongoose.connection, target);
  fixture = await import('../../dist/testing/phase1Fixtures.js'); models = fixture.fixtureModels; await fixture.seedPhase1Fixtures();
  communications = await import('../../dist/services/communications.js');
  app = (await import('../../dist/app.js')).createApp(); app.locals.academicNow = () => clock;
  server = app.listen(0, '127.0.0.1'); await once(server, 'listening'); base = `http://127.0.0.1:${server.address().port}/api`; tokens = {};
  for (const [role, name] of Object.entries({ teacher: 'lecturer1.a', otherTeacher: 'lecturer2.a', student: 'student1.a', peer: 'student2.a', wrongClass: 'student3.a', foreignStudent: 'student1.b', foreign: 'admin.b', admin: 'admin.a', platform: 'super' })) {
    const result = await request('/auth/login', null, 'POST', { identifier: `${name}@phase1.example.test`, password: fixture.FIXTURE_PASSWORD }); assert.equal(result.status, 200); tokens[role] = result.body.user.token;
  }
});
after(async () => { if (server) await new Promise(resolve => server.close(resolve)); await mongoose?.disconnect(); });

test('M10 collection/index provisioning rehearses audit failure, additive apply, preservation, no-op and pre-use rollback', async () => {
  const core = require('../../scripts/phase7-index-core.cjs'), { snapshot, digest } = require('../../scripts/phase2-deployment-core.cjs'), db = mongoose.connection.db;
  for (const name of core.collections) { assert.equal(await db.collection(name).countDocuments({}), 0); await db.collection(name).drop(); }
  const before = (await snapshot(db)).filter(row => !['auditevents', core.JOURNAL].includes(row.name));
  const Collection = db.collection('auditevents').constructor, original = Collection.prototype.insertOne;
  Collection.prototype.insertOne = function (...args) { if (this.collectionName === 'auditevents') throw new Error('Synthetic M10 audit failure'); return original.apply(this, args); };
  try { await assert.rejects(core.apply(db, await core.inspect(db)), /Synthetic M10 audit failure/); } finally { Collection.prototype.insertOne = original; }
  await assert.rejects(core.inspect(db), /Partial/); await core.rollback(db);
  assert.equal(digest((await snapshot(db)).filter(row => !['auditevents', core.JOURNAL].includes(row.name))), digest(before));
  assert.equal((await core.apply(db, await core.inspect(db))).noOp, false);
  await core.rollback(db); assert.equal((await core.rollback(db)).noOp, true);
  assert.equal((await core.apply(db, await core.inspect(db))).noOp, false);
  const after = await snapshot(db); assert.equal((await core.apply(db, await core.inspect(db))).noOp, true); assert.equal(digest(await snapshot(db)), digest(after));
  await db.collection('harassmentreports').updateOne({ _id: oid(1807) }, { $set: { caseHistory: [{ action: 'internal-note' }] } });
  try { await assert.rejects(core.rollback(db), /cases are in use/); }
  finally { await db.collection('harassmentreports').updateOne({ _id: oid(1807) }, { $unset: { caseHistory: 1 } }); }
  assert.equal(digest(await snapshot(db)), digest(after));
});

test('notice audiences, publication windows and creator permissions survive direct IDs and query overrides', async () => {
  const result = await request('/data/announcements', tokens.teacher, 'POST', notice({ targetClassId: String(oid(1011)) })); assert.equal(result.status, 201, JSON.stringify(result.body)); const id = result.body.data._id;
  assert.equal((await request(`/data/announcements/${id}`, tokens.student)).status, 200);
  for (const token of [tokens.wrongClass, tokens.foreignStudent, tokens.otherTeacher]) assert.equal((await request(`/data/announcements/${id}`, token)).status, 403);
  assert.equal((await request(`/data/announcements/${id}`, tokens.admin, 'PATCH', { title: 'Admin cannot widen creator audience' })).status, 403);
  assert.equal((await request('/data/announcements', tokens.teacher, 'POST', notice({ targetClassId: String(oid(1012)) }))).status, 403);
  for (const changes of [{ targetRoles: [] }, { targetRoles: ['all', 'student'] }, { publishedAt: 'bad' }, { expiresAt: '2019-01-01' }]) assert.equal((await request('/data/announcements', tokens.admin, 'POST', notice(changes))).status, 400);
  const scheduled = await request('/data/announcements', tokens.admin, 'POST', notice({ publishedAt: '2099-01-01T00:00:00Z' })); assert.equal(scheduled.status, 201);
  assert.equal((await request(`/data/announcements/${scheduled.body.data._id}`, tokens.student)).status, 403);
  const expired = await request('/data/announcements', tokens.admin, 'POST', notice({ expiresAt: '2021-01-01' })); assert.equal(expired.status, 201); assert.equal((await request(`/data/announcements/${expired.body.data._id}`, tokens.student)).status, 403);
});

test('committed delivery is retryable, private, at most once and revoked destinations are denied', async () => {
  const created = await request('/data/announcements', tokens.teacher, 'POST', notice({ targetClassId: String(oid(1011)) })); assert.equal(created.status, 201);
  const id = created.body.data._id, event = await models.CommunicationEvent.findOne({ resourceId: id }).lean(); assert.ok(event);
  const before = await models.Notification.countDocuments({ eventId: event._id }); assert.equal(before, 0);
  const original = models.Notification.updateOne;
  models.Notification.updateOne = () => { throw new Error('Synthetic provider outage with secret content'); };
  try { const result = await communications.deliverCommunications(); assert.ok(result.failed > 0); } finally { models.Notification.updateOne = original; }
  const failure = await models.CommunicationEvent.findById(event._id).lean(); assert.equal(failure.state, 'pending'); assert.equal(failure.lastFailure, 'delivery_failed');
  const monitor = await request('/communications/delivery', tokens.admin); assert.ok(monitor.body.data.failed > 0); assert.ok(!JSON.stringify(monitor.body).includes('recipients'));
  assert.equal((await request('/communications/delivery', tokens.student)).status, 403);
  await request('/communications/delivery/retry', tokens.admin, 'POST', {});
  await communications.deliverCommunications(); await communications.deliverCommunications();
  assert.equal(await models.Notification.countDocuments({ eventId: event._id }), 2);
  const own = await models.Notification.findOne({ eventId: event._id, userId: oid(1401) }).lean(); assert.ok(own);
  assert.equal((await request(`/data/notifications/${own._id}`, tokens.peer)).status, 403);
  assert.equal((await request(`/data/notifications/${own._id}`, tokens.student, 'PATCH', { isRead: true })).status, 200);
  assert.equal((await request(`/communications/notifications/${own._id}/destination`, tokens.student)).status, 200);
  await request(`/data/announcements/${id}`, tokens.teacher, 'PATCH', { expiresAt: '2021-01-01' });
  assert.equal((await request(`/communications/notifications/${own._id}/destination`, tokens.student)).status, 403);
  assert.equal((await request('/data/notifications', tokens.admin, 'POST', { userId: String(oid(1401)), title: 'Forged', message: 'Forged' })).status, 403);
});

test('failed domain/audit writes leave neither source records nor success delivery jobs', async () => {
  const events = await models.CommunicationEvent.countDocuments({}), sources = await models.Announcement.countDocuments({});
  const original = models.AuditEvent.prototype.save;
  models.AuditEvent.prototype.save = async () => { throw new Error('Synthetic audit failure'); };
  try { assert.equal((await request('/data/announcements', tokens.admin, 'POST', notice())).status, 500); } finally { models.AuditEvent.prototype.save = original; }
  assert.equal(await models.CommunicationEvent.countDocuments({}), events); assert.equal(await models.Announcement.countDocuments({}), sources);
});

test('scheduled/dropped notices and narrowed audiences cannot leak notifications; platform roles stay separate', async () => {
  const created = await request('/data/announcements', tokens.admin, 'POST', notice()); assert.equal(created.status, 201);
  const id = created.body.data._id;
  await request(`/data/announcements/${id}`, tokens.admin, 'PATCH', { targetClassId: String(oid(1012)) });
  await communications.deliverCommunications();
  const event = await models.CommunicationEvent.findOne({ resourceId: id }).lean();
  assert.equal(await models.Notification.countDocuments({ eventId: event._id, userId: oid(1401) }), 0);
  assert.equal(await models.Notification.countDocuments({ eventId: event._id }), 2);
  const dropped = await request('/data/announcements', tokens.admin, 'POST', notice());
  assert.equal((await request(`/data/announcements/${dropped.body.data._id}`, tokens.admin, 'DELETE', {})).status, 200);
  await communications.deliverCommunications();
  const cancelled = await models.CommunicationEvent.findOne({ resourceId: dropped.body.data._id }).lean(); assert.equal(cancelled.state, 'expired'); assert.equal(await models.Notification.countDocuments({ eventId: cancelled._id }), 0);
  const platform = await request('/data/announcements', tokens.platform, 'POST', notice({ targetRoles: ['university_admin'] })); assert.equal(platform.status, 201);
  assert.equal((await request(`/data/announcements/${platform.body.data._id}`, tokens.admin)).status, 200);
  assert.equal((await request(`/data/announcements/${platform.body.data._id}`, tokens.student)).status, 403);
  await communications.deliverCommunications();
  const job = await models.CommunicationEvent.findOne({ resourceId: platform.body.data._id }).lean(); assert.equal(await models.Notification.countDocuments({ eventId: job._id, userId: oid(1401) }), 0);
  const own = await models.Notification.findOne({ userId: oid(1401) }).lean(); assert.equal((await request(`/data/notifications/${own._id}`, tokens.student, 'PATCH', { isRead: 'true' })).status, 400);
  const extended = await request('/data/announcements', tokens.admin, 'POST', notice({ expiresAt: '2021-01-01' })); assert.equal(extended.status, 201);
  assert.equal((await request(`/data/announcements/${extended.body.data._id}`, tokens.admin, 'PATCH', { expiresAt: '2099-01-01' })).status, 200);
  await communications.deliverCommunications();
  const renewed = await models.CommunicationEvent.findOne({ resourceId: extended.body.data._id }).lean(); assert.equal(renewed.state, 'delivered'); assert.equal(await models.Notification.countDocuments({ eventId: renewed._id }), 4);
});

test('all published material events commit once, concurrent delivery stays unique and new enrollment is not added', async () => {
  for (const resource of ['assignments', 'practicals', 'resources']) {
    const row = await publish(resource), event = await models.CommunicationEvent.findOne({ resourceId: row._id }).lean();
    assert.ok(event); assert.equal(event.recipients.length, 2);
    const edited = await request(`/data/${resource}/${row._id}`, tokens.teacher, 'PATCH', { expectedVersion: row.version, title: 'Publication title edit' });
    assert.equal(edited.status, 200, JSON.stringify(edited.body));
    assert.equal(await models.CommunicationEvent.countDocuments({ resourceId: row._id }), 1);
    await models.Student.updateOne({ _id: oid(1503) }, { $set: { classId: oid(1011) } });
    try {
      await Promise.all([communications.deliverCommunications(), communications.deliverCommunications()]);
      assert.equal(await models.Notification.countDocuments({ eventId: event._id }), 2);
      assert.equal(await models.Notification.countDocuments({ eventId: event._id, userId: oid(1403) }), 0);
      const notification = await models.Notification.findOne({ eventId: event._id, userId: oid(1401) }).lean();
      assert.equal((await request(`/communications/notifications/${notification._id}/destination`, tokens.student)).status, 200);
    } finally { await models.Student.updateOne({ _id: oid(1503) }, { $set: { classId: oid(1012) } }); }
  }
});

test('publication, audit and durable event writes roll back together for each material type', async () => {
  const definitions = { assignments: models.Assignment, practicals: models.PracticalExercise, resources: models.LearningResource };
  for (const [resource, model] of Object.entries(definitions)) {
    for (const failure of ['audit', 'queue']) {
      const row = await draft(resource), audits = await models.AuditEvent.countDocuments({ resourceId: row._id });
      const original = failure === 'audit' ? models.AuditEvent.prototype.save : models.CommunicationEvent.updateOne;
      const fail = () => { throw new Error('Synthetic publication transaction failure'); };
      if (failure === 'audit') models.AuditEvent.prototype.save = fail; else models.CommunicationEvent.updateOne = fail;
      try {
        const result = await request(`/data/${resource}/${row._id}`, tokens.teacher, 'PATCH', { expectedVersion: row.version, ...(resource === 'resources' ? { isPublished: true } : { status: 'published' }) });
        assert.equal(result.status, 500, JSON.stringify(result.body));
      } finally { if (failure === 'audit') models.AuditEvent.prototype.save = original; else models.CommunicationEvent.updateOne = original; }
      const unchanged = await model.findById(row._id).lean();
      assert.equal(unchanged.version, row.version);
      assert.equal(resource === 'resources' ? unchanged.isPublished : unchanged.status, resource === 'resources' ? false : 'draft');
      assert.equal(await models.CommunicationEvent.countDocuments({ resourceId: row._id }), 0);
      assert.equal(await models.AuditEvent.countDocuments({ resourceId: row._id }), audits);
    }
  }
});

test('queued publication delivery rechecks current tenant, class, account and publication eligibility', async () => {
  const scenarios = [
    { change: () => models.Student.updateOne({ _id: oid(1501) }, { $set: { classId: oid(1012) } }), restore: () => models.Student.updateOne({ _id: oid(1501) }, { $set: { classId: oid(1011) } }) },
    { change: () => models.User.updateOne({ _id: oid(1401) }, { $set: { universityId: oid(2000) } }), restore: () => models.User.updateOne({ _id: oid(1401) }, { $set: { universityId: oid(1000) } }) },
    { change: () => models.User.updateOne({ _id: oid(1401) }, { $set: { role: 'lecturer' } }), restore: () => models.User.updateOne({ _id: oid(1401) }, { $set: { role: 'student' } }) },
    { change: () => models.User.updateOne({ _id: oid(1401) }, { $set: { status: 'inactive' } }), restore: () => models.User.updateOne({ _id: oid(1401) }, { $set: { status: 'active' } }) },
    { change: () => models.Student.updateOne({ _id: oid(1501) }, { $set: { status: 'inactive' } }), restore: () => models.Student.updateOne({ _id: oid(1501) }, { $set: { status: 'active' } }) },
  ];
  for (const scenario of scenarios) {
    const row = await publish('practicals'), event = await models.CommunicationEvent.findOne({ resourceId: row._id }).lean();
    await scenario.change();
    try {
      await communications.deliverCommunications();
      assert.equal(await models.Notification.countDocuments({ eventId: event._id, userId: oid(1401) }), 0);
      assert.equal(await models.Notification.countDocuments({ eventId: event._id, userId: oid(1402) }), 1);
    } finally { await scenario.restore(); }
  }
  for (const remove of [false, true]) {
    const row = await publish('resources'), event = await models.CommunicationEvent.findOne({ resourceId: row._id }).lean();
    const response = await request(`/data/resources/${row._id}`, tokens.teacher, remove ? 'DELETE' : 'PATCH', { expectedVersion: row.version, ...(remove ? {} : { isPublished: false }) });
    assert.equal(response.status, 200, JSON.stringify(response.body));
    await communications.deliverCommunications();
    assert.equal(await models.Notification.countDocuments({ eventId: event._id }), 0);
    assert.equal((await models.CommunicationEvent.findById(event._id).lean()).state, 'expired');
  }
});

test('ordinary worker delivers on its timer and recovers committed jobs after a process restart', { timeout: 60000 }, async () => {
  const { fork } = require('node:child_process'), { resolve } = require('node:path');
  const waitFor = async (predicate, timeout) => {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) { if (await predicate()) return; await new Promise(resolveDelay => setTimeout(resolveDelay, 100)); }
    assert.fail('The ordinary delivery worker did not reach the expected persisted state.');
  };
  let child;
  const start = async () => {
    child = fork(resolve(__dirname, '../helpers/communications-worker.cjs'), [], { stdio: ['ignore', 'ignore', 'pipe', 'ipc'], windowsHide: true });
    await new Promise((resolveReady, reject) => {
      const timeout = setTimeout(() => reject(new Error('Owned worker did not become ready.')), 10000);
      child.once('error', error => { clearTimeout(timeout); reject(error); });
      child.once('exit', () => { clearTimeout(timeout); reject(new Error('Owned worker exited before readiness.')); });
      child.once('message', message => { clearTimeout(timeout); message === 'ready' ? resolveReady() : reject(new Error('Owned worker could not start.')); });
    });
  };
  const stop = async () => {
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    const current = child, exited = once(current, 'exit');
    current.send('stop');
    const deadline = setTimeout(() => current.kill(), 3000);
    try { await exited; } finally { clearTimeout(deadline); child = null; }
  };
  const create = async () => {
    const created = await request('/data/announcements', tokens.admin, 'POST', notice()); assert.equal(created.status, 201);
    return models.CommunicationEvent.findOne({ resourceId: created.body.data._id }).lean();
  };
  const delivered = event => models.CommunicationEvent.exists({ _id: event._id, state: 'delivered' });
  try {
    const first = await create(); await start(); await waitFor(() => delivered(first), 10000);
    // The worker's startup pass has completed; the next event requires its normal timer.
    const next = await create(); await waitFor(() => delivered(next), 25000);
    await stop();
    const retained = await create(); assert.equal(await models.Notification.countDocuments({ eventId: retained._id }), 0);
    await start(); await waitFor(() => delivered(retained), 10000);
    assert.equal(await models.Notification.countDocuments({ eventId: retained._id }), 4);
  } finally { await stop(); }
});

const scores = changes => ({ rating: 4, teachingQuality: 5, communication: 3, comments: 'Synthetic moderator-only comment', ...changes });
test('fixed anonymous periods reject overlaps, spoofing, wrong actors and generic anonymous CRUD', async () => {
  const body = { subjectId: String(oid(1021)), lecturerId: String(oid(1201)), label: '2026 Semester 1', academicYear: '2026/2027', semester: 1, opensAt: '2026-10-30T00:00:00Z', closesAt: '2026-11-01T00:00:00Z' };
  for (const actor of [null, tokens.teacher, tokens.student, tokens.platform]) assert.equal((await request('/feedback/periods', actor, 'POST', body)).status, actor ? 403 : 401);
  assert.equal((await request('/feedback/periods', tokens.foreign, 'POST', body)).status, 403);
  for (const changes of [{ universityId: String(oid(2000)) }, { classId: String(oid(1011)) }, { closesAt: 'bad' }, { label: '' }]) assert.equal((await request('/feedback/periods', tokens.admin, 'POST', { ...body, ...changes })).status, 400);
  const created = await request('/feedback/periods', tokens.admin, 'POST', body); assert.equal(created.status, 201, JSON.stringify(created.body)); feedbackPeriod = created.body.data;
  assert.equal((await request('/feedback/periods', tokens.admin, 'POST', { ...body, opensAt: '2026-10-31T00:00:00Z' })).status, 409);
  assert.equal((await request('/data/feedback', tokens.student, 'POST', { lecturerId: String(oid(1201)), subjectId: String(oid(1021)), rating: 4, isAnonymous: true })).status, 409);
  assert.equal((await request('/data/feedback', tokens.student, 'POST', { lecturerId: String(oid(1201)), subjectId: String(oid(1021)), rating: 4, isAnonymous: false, comments: 'Identifiable ordinary response' })).status, 201);
  for (const actor of [tokens.teacher, tokens.otherTeacher, tokens.admin, tokens.platform]) assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/responses`, actor, 'POST', scores())).status, 403);
  for (const actor of [tokens.wrongClass, tokens.foreignStudent]) assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/responses`, actor, 'POST', scores())).status, 403);
  for (const changes of [{ rating: 0 }, { teachingQuality: 6 }, { communication: '3' }, { submittedByUserId: String(oid(1402)) }, { classId: String(oid(1011)) }, { comments: 'a'.repeat(2001) }]) assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/responses`, tokens.student, 'POST', scores(changes))).status, 400);
  const legacy = await models.Feedback.findById(oid(1806)).lean(); assert.equal(legacy.submittedByUserId, null);
});

test('anonymous participation rolls back on response failure and exposes no author/response audit join', async () => {
  const original = models.AnonymousFeedbackResponse.collection.insertOne, auditCount = await models.AuditEvent.countDocuments({ actorUserId: oid(1401) });
  models.AnonymousFeedbackResponse.collection.insertOne = async () => { throw new Error('Synthetic anonymous response write failure'); };
  try { assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/responses`, tokens.student, 'POST', scores())).status, 500); }
  finally { models.AnonymousFeedbackResponse.collection.insertOne = original; }
  assert.equal(await models.FeedbackEligibility.countDocuments({ periodId: feedbackPeriod._id }), 0); assert.equal(await models.AnonymousFeedbackResponse.countDocuments({ periodId: feedbackPeriod._id }), 0);
  const concurrent = await Promise.all([1, 2].map(() => request(`/feedback/periods/${feedbackPeriod._id}/responses`, tokens.student, 'POST', scores())));
  assert.deepEqual(concurrent.map(row => row.status).sort(), [201, 409]);
  const accepted = concurrent.find(row => row.status === 201).body.data; assert.deepEqual(accepted, { accepted: true });
  const response = await models.AnonymousFeedbackResponse.findOne({ periodId: feedbackPeriod._id }).lean(), eligibility = await models.FeedbackEligibility.findOne({ periodId: feedbackPeriod._id }).lean();
  assert.deepEqual(Object.keys(response).sort(), ['_id', 'universityId', 'periodId', 'rating', 'teachingQuality', 'communication', 'comments', 'moderation'].sort());
  assert.deepEqual(Object.keys(eligibility).sort(), ['_id', 'universityId', 'periodId', 'userId'].sort());
  assert.notEqual(String(response._id), String(eligibility._id)); assert.equal(await models.AuditEvent.countDocuments({ actorUserId: oid(1401) }), auditCount);
  for (const resource of ['anonymousfeedbackresponses', 'feedbackeligibilities', 'feedbackperiods', 'anonymous-feedback', 'feedback-eligibility']) for (const actor of [tokens.student, tokens.teacher, tokens.admin, tokens.platform]) assert.equal((await request(`/data/${resource}`, actor)).status, 404);
  assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/moderation`, tokens.student)).status, 403);
  assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/moderation`, tokens.teacher)).status, 403);
  assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/aggregate`, tokens.otherTeacher)).status, 403);
  assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/aggregate`, tokens.foreign)).status, 403);
});

async function addCohort() {
  const { generateToken } = await import('../../dist/utils/auth.js');
  const template = await models.User.findById(oid(1401)).select('+password').lean();
  cohortTokens = [tokens.student, tokens.peer];
  for (const number of [5, 6, 7]) {
    const userId = oid(1400 + number);
    await models.User.create({ _id: userId, universityId: oid(1000), role: 'student', firstName: 'Cohort', lastName: `Student ${number}`, email: `phase7.${number}@phase1.example.test`, password: template.password, status: 'active' });
    await models.Student.create({ universityId: oid(1000), userId, departmentId: oid(1002), courseId: oid(1003), batchId: oid(1004), classId: oid(1011), studentId: `P7-STU${number}`, registrationNo: `P7-REG${number}`, status: 'active' });
    cohortTokens.push(generateToken({ id: String(userId), role: 'student', universityId: String(oid(1000)) }));
  }
}
test('five-response threshold remains closed until fixed-period closure and completed moderation', async () => {
  await addCohort();
  for (const actor of cohortTokens.slice(1)) assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/responses`, actor, 'POST', scores())).status, 201);
  assert.equal(await models.AnonymousFeedbackResponse.countDocuments({ periodId: feedbackPeriod._id }), 5);
  const rows = (await request(`/feedback/periods/${feedbackPeriod._id}/moderation`, tokens.admin)).body.data;
  for (const row of rows.slice(0, 4)) assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/moderation/${row._id}`, tokens.admin, 'PATCH', { moderation: 'approved' })).status, 200);
  assert.deepEqual((await request(`/feedback/periods/${feedbackPeriod._id}/aggregate`, tokens.teacher)).body.data, { available: false, ratings: null });
  assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/finalize`, tokens.admin, 'POST', { expectedVersion: 0 })).status, 409);
  clock = Date.parse('2026-11-01T00:00:00Z');
  assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/finalize`, tokens.admin, 'POST', { expectedVersion: 0 })).status, 409);
  const final = rows[4]; assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/moderation/${final._id}`, tokens.admin, 'PATCH', { moderation: 'approved' })).status, 200);
  assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/responses`, tokens.wrongClass, 'POST', scores())).status, 409);
  const originalAudit = models.AuditEvent.prototype.save; models.AuditEvent.prototype.save = () => { throw new Error('Synthetic final aggregate audit failure'); };
  try { assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/finalize`, tokens.admin, 'POST', { expectedVersion: 0 })).status, 500); }
  finally { models.AuditEvent.prototype.save = originalAudit; }
  assert.equal((await models.FeedbackPeriod.findById(feedbackPeriod._id).lean()).state, 'open');
  assert.deepEqual((await request(`/feedback/periods/${feedbackPeriod._id}/aggregate`, tokens.teacher)).body.data, { available: false, ratings: null });
  assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/finalize`, tokens.admin, 'POST', { expectedVersion: 0 })).status, 200);
  assert.deepEqual((await request(`/feedback/periods/${feedbackPeriod._id}/aggregate`, tokens.teacher)).body.data, { available: true, ratings: { rating: 4, teachingQuality: 5, communication: 3 } });
  assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/finalize`, tokens.admin, 'POST', { expectedVersion: 1 })).status, 409);
  assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/moderation/${final._id}`, tokens.admin, 'PATCH', { moderation: 'rejected' })).status, 409);
});

test('aggregate filters, details, exports, counts and raw routes cannot bypass anonymity or frozen snapshots', async () => {
  const original = JSON.stringify((await request(`/feedback/periods/${feedbackPeriod._id}/aggregate`, tokens.teacher)).body);
  for (const query of ['classId=' + oid(1011), 'from=2026-10-31', 'rating=5', 'count=true', 'export=csv', 'page=2', 'studentId=' + oid(1501), 'periodId[$ne]=x']) assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/aggregate?${query}`, tokens.teacher)).status, 400);
  const listing = await request('/feedback/periods', tokens.teacher); assert.equal(listing.status, 200); assert.ok(!JSON.stringify(listing.body).includes('comments')); assert.ok(!JSON.stringify(listing.body).includes('responseCount'));
  for (const route of ['responses', 'export', 'count', 'eligibility']) assert.equal((await request(`/feedback/periods/${feedbackPeriod._id}/${route}`, tokens.teacher)).status, 404);
  const raw = await models.AnonymousFeedbackResponse.findOne({ periodId: feedbackPeriod._id }).lean();
  assert.equal((await request(`/data/feedback/${raw._id}`, tokens.teacher)).status, 403);
  assert.equal((await request(`/data/feedback/${oid(1806)}`, tokens.teacher)).status, 403);
  assert.equal((await request(`/data/feedback/${oid(1806)}`, tokens.admin)).status, 403);
  const audits = await request('/security/audit', tokens.admin); assert.ok(!JSON.stringify(audits.body).includes(String(raw._id))); assert.ok(!JSON.stringify(audits.body).includes('Synthetic moderator-only comment'));
  assert.equal(JSON.stringify((await request(`/feedback/periods/${feedbackPeriod._id}/aggregate`, tokens.teacher)).body), original);
  await assert.rejects(require('../../scripts/phase7-index-core.cjs').rollback(mongoose.connection.db), /in use/);
});

test('four approved responses remain suppressed; moderators cannot publish a tiny-group aggregate', async () => {
  const body = { subjectId: String(oid(1021)), lecturerId: String(oid(1201)), label: 'Following fixed period', academicYear: '2026/2027', semester: 1, opensAt: '2026-11-01T00:00:00Z', closesAt: '2026-11-02T00:00:00Z' };
  assert.equal((await request('/feedback/periods', tokens.admin, 'POST', body)).status, 409);
  await models.Batch.updateOne({ _id: oid(1004) }, { $set: { academicYear: '2027/2028' } });
  const created = await request('/feedback/periods', tokens.admin, 'POST', { ...body, academicYear: '2027/2028' }); assert.equal(created.status, 201, JSON.stringify(created.body));
  const id = created.body.data._id;
  for (const actor of cohortTokens) assert.equal((await request(`/feedback/periods/${id}/responses`, actor, 'POST', scores())).status, 201);
  await models.Batch.updateOne({ _id: oid(1004) }, { $set: { academicYear: '2026/2027' } });
  const responses = (await request(`/feedback/periods/${id}/moderation`, tokens.admin)).body.data;
  for (const [index, row] of responses.entries()) assert.equal((await request(`/feedback/periods/${id}/moderation/${row._id}`, tokens.admin, 'PATCH', { moderation: index < 4 ? 'approved' : 'rejected' })).status, 200);
  clock = Date.parse('2026-11-02T00:00:00Z');
  assert.equal((await request(`/feedback/periods/${id}/finalize`, tokens.admin, 'POST', { expectedVersion: 0 })).status, 200);
  assert.deepEqual((await request(`/feedback/periods/${id}/aggregate`, tokens.teacher)).body.data, { available: false, ratings: null });
});

const caseAction = async (action, body = {}, actor = tokens.admin) => {
  const result = await request(`/cases/${caseRow._id}/actions`, actor, 'POST', { action, expectedVersion: caseRow.version || 0, ...body });
  if (result.status === 200) caseRow = result.body.data;
  return result;
};
test('students report without placement; handler grants alone authorize case details and management', async () => {
  await models.Student.updateOne({ _id: oid(1501) }, { $set: { classId: null } });
  try {
    const created = await request('/data/harassment-reports', tokens.student, 'POST', { category: 'other', subject: 'Phase 7 private concern', description: 'Synthetic sensitive description', reportedByUserId: String(oid(1402)), status: 'resolved', adminNotes: 'Forged notes' });
    assert.equal(created.status, 201, JSON.stringify(created.body)); caseRow = created.body.data; assert.equal(caseRow.reportedByUserId, String(oid(1401))); assert.equal(caseRow.status, 'submitted'); assert.equal(caseRow.adminNotes, undefined);
    assert.equal((await request(`/data/harassment-reports/${caseRow._id}`, tokens.student)).status, 200);
  } finally { await models.Student.updateOne({ _id: oid(1501) }, { $set: { classId: oid(1011) } }); }
  for (const actor of [tokens.peer, tokens.teacher, tokens.platform, tokens.admin, tokens.foreign]) assert.equal((await request(`/data/harassment-reports/${caseRow._id}`, actor)).status, 403);
  assert.equal((await request(`/cases/${caseRow._id}/actions`, tokens.admin, 'POST', { action: 'transition', status: 'under_review', expectedVersion: 0 })).status, 403);
  assert.equal((await request(`/security/case-handlers/${oid(1050)}`, tokens.platform, 'PATCH', { active: true })).status, 200);
  assert.equal((await request(`/data/harassment-reports/${caseRow._id}`, tokens.admin)).status, 200);
  assert.equal((await request(`/data/harassment-reports/${caseRow._id}`, tokens.admin, 'PATCH', { status: 'resolved', adminNotes: 'Generic bypass' })).status, 409);
  assert.equal((await request(`/data/harassment-reports/${caseRow._id}`, tokens.student, 'PATCH', { description: 'Updated concern', expectedVersion: 0 })).status, 200);
  caseRow = (await request(`/data/harassment-reports/${caseRow._id}`, tokens.admin)).body.data;
  assert.equal((await caseAction('transition', { status: 'resolved' })).status, 409);
  assert.equal((await caseAction('transition', { status: 'under_review' })).status, 200);
  assert.equal((await request(`/data/harassment-reports/${caseRow._id}`, tokens.student, 'PATCH', { description: 'Too late', expectedVersion: caseRow.version })).status, 403);
});

test('internal notes stay private while student-visible updates and transitions queue content-free notifications', async () => {
  const before = await models.CommunicationEvent.countDocuments({ resourceId: caseRow._id });
  assert.equal((await caseAction('internal-note', { message: 'SECRET internal handler note' })).status, 200);
  assert.equal(await models.CommunicationEvent.countDocuments({ resourceId: caseRow._id }), before);
  assert.equal((await caseAction('student-update', { message: 'PRIVATE student-visible case update' })).status, 200);
  assert.equal(await models.CommunicationEvent.countDocuments({ resourceId: caseRow._id }), before + 1);
  const own = await request(`/data/harassment-reports/${caseRow._id}`, tokens.student), list = await request('/data/harassment-reports', tokens.student);
  assert.ok(JSON.stringify(own.body).includes('PRIVATE student-visible case update'));
  for (const result of [own, list]) for (const text of ['SECRET internal handler note', 'internalNotes', 'caseHistory', 'adminNotes', 'assignedHandlerUserId']) assert.ok(!JSON.stringify(result.body).includes(text), text);
  for (const field of ['adminNotes', 'internalNotes', 'assignedHandlerUserId']) assert.equal((await request(`/data/harassment-reports?${field}=SECRET`, tokens.student)).status, 400);
  await communications.deliverCommunications(); await communications.deliverCommunications();
  const events = await models.CommunicationEvent.find({ resourceId: caseRow._id }).lean(), notifications = await models.Notification.find({ eventId: { $in: events.map(row => row._id) } }).lean();
  assert.equal(notifications.length, before + 1); assert.ok(notifications.every(row => String(row.userId) === String(oid(1401))));
  assert.ok(!JSON.stringify(notifications).includes('PRIVATE student-visible')); assert.ok(!JSON.stringify(notifications).includes('SECRET')); assert.ok(!JSON.stringify(notifications).includes('Updated concern'));
  const audit = await models.AuditEvent.find({ scope: 'sensitive', resourceId: caseRow._id }).lean(); assert.ok(audit.some(row => row.action === 'case.read')); assert.ok(!JSON.stringify(audit).includes('SECRET'));
});

test('case concurrency and audit/queue failures preserve prior notes, status, version and pending jobs', async () => {
  const version = caseRow.version;
  const concurrent = await Promise.all(['First note', 'Second note'].map(message => request(`/cases/${caseRow._id}/actions`, tokens.admin, 'POST', { action: 'internal-note', expectedVersion: version, message })));
  assert.deepEqual(concurrent.map(row => row.status).sort(), [200, 409]); caseRow = concurrent.find(row => row.status === 200).body.data;
  for (const target of ['audit', 'queue']) {
    const original = target === 'audit' ? models.AuditEvent.prototype.save : models.CommunicationEvent.updateOne;
    const before = await models.HarassmentReport.findById(caseRow._id).lean(), events = await models.CommunicationEvent.countDocuments({ resourceId: caseRow._id });
    const fail = () => { throw new Error('Synthetic case transaction failure'); };
    if (target === 'audit') models.AuditEvent.prototype.save = fail; else models.CommunicationEvent.updateOne = fail;
    try { assert.equal((await caseAction('student-update', { message: 'Must roll back' })).status, 500); }
    finally { if (target === 'audit') models.AuditEvent.prototype.save = original; else models.CommunicationEvent.updateOne = original; }
    assert.deepEqual(await models.HarassmentReport.findById(caseRow._id).lean(), before); assert.equal(await models.CommunicationEvent.countDocuments({ resourceId: caseRow._id }), events);
  }
  const original = models.AuditEvent.prototype.save; models.AuditEvent.prototype.save = () => { throw new Error('Synthetic sensitive read audit failure'); };
  try { for (const actor of [tokens.admin, tokens.student]) { const result = await request(`/data/harassment-reports/${caseRow._id}`, actor); assert.equal(result.status, 500); assert.ok(!JSON.stringify(result.body).includes('Updated concern')); } }
  finally { models.AuditEvent.prototype.save = original; }
});

test('escalation requires a same-university active grant; revocation immediately denies case APIs', async () => {
  assert.equal((await caseAction('escalate', { handlerUserId: String(oid(2050)) })).status, 403);
  assert.equal((await caseAction('escalate', { handlerUserId: String(oid(1101)) })).status, 403);
  assert.equal((await caseAction('escalate', { handlerUserId: String(oid(1050)) })).status, 200);
  const administrator = await models.User.findById(oid(1050)).select('+password').lean();
  await models.User.create({ _id: oid(1060), universityId: oid(1000), role: 'university_admin', firstName: 'Second', lastName: 'Handler', email: 'phase7.handler@phase1.example.test', password: administrator.password, status: 'active' });
  assert.equal((await caseAction('escalate', { handlerUserId: String(oid(1060)) })).status, 403);
  assert.equal((await request(`/security/case-handlers/${oid(1060)}`, tokens.platform, 'PATCH', { active: true })).status, 200);
  assert.equal((await caseAction('escalate', { handlerUserId: String(oid(1060)) })).status, 200);
  const handlerToken = (await import('../../dist/utils/auth.js')).generateToken({ id: String(oid(1060)), role: 'university_admin', universityId: String(oid(1000)) });
  assert.equal((await request(`/data/harassment-reports/${caseRow._id}`, handlerToken)).status, 200);
  assert.equal((await request(`/security/case-handlers/${oid(1060)}`, tokens.platform, 'PATCH', { active: false })).status, 200);
  assert.equal((await request(`/data/harassment-reports/${caseRow._id}`, handlerToken)).status, 403);
  assert.equal((await caseAction('escalate', { handlerUserId: String(oid(1060)) })).status, 403);
  assert.equal((await request(`/security/case-handlers/${oid(1050)}`, tokens.platform, 'PATCH', { active: false })).status, 200);
  for (const route of [`/data/harassment-reports/${caseRow._id}`, '/data/harassment-reports', '/cases/handlers', '/security/case-audit']) assert.equal((await request(route, tokens.admin)).status, 403);
  assert.equal((await caseAction('internal-note', { message: 'Revoked write' })).status, 403);
  assert.equal((await request(`/security/case-handlers/${oid(1050)}`, tokens.platform, 'PATCH', { active: true })).status, 200);
  assert.equal((await caseAction('transition', { status: 'resolved' })).status, 200);
  assert.equal((await caseAction('student-update', { message: 'After finalization' })).status, 409);
  assert.equal((await request(`/data/harassment-reports/${caseRow._id}`, tokens.student, 'DELETE', {})).status, 403);
  assert.equal((await request(`/data/harassment-reports/${caseRow._id}`, tokens.admin, 'DELETE', {})).status, 403);
  assert.equal((await models.HarassmentReport.findById(caseRow._id).lean()).status, 'resolved');
});

test('case evidence requires current grants for metadata/downloads and sensitive read audit fails closed', async () => {
  const { createHash, randomBytes } = require('node:crypto'), bytes = Buffer.from('Phase 7 synthetic private case evidence.\n');
  const intent = await request('/files/intents', tokens.student, 'POST', { resource: 'harassment-reports', name: 'phase7-case-evidence.txt', size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), requestKey: randomBytes(16).toString('hex') }); assert.equal(intent.status, 201, JSON.stringify(intent.body));
  const fileId = intent.body.data._id;
  const upload = await fetch(base + `/files/${fileId}/content`, { method: 'PUT', headers: { Authorization: `Bearer ${tokens.student}`, 'Content-Type': 'application/octet-stream' }, body: new Uint8Array(bytes) }); assert.equal(upload.status, 200, await upload.text());
  const created = await request('/data/harassment-reports', tokens.student, 'POST', { category: 'other', subject: 'Evidence access test', description: 'Synthetic only', fileIds: [fileId] }); assert.equal(created.status, 201, JSON.stringify(created.body));
  const download = async actor => { const result = await fetch(base + `/files/${fileId}/content`, { headers: { Authorization: `Bearer ${actor}` } }); return { status: result.status, bytes: Buffer.from(await result.arrayBuffer()) }; };
  for (const actor of [tokens.student, tokens.admin]) { assert.equal((await request(`/files/${fileId}`, actor)).status, 200); assert.deepEqual((await download(actor)).bytes, bytes); }
  for (const actor of [tokens.peer, tokens.teacher, tokens.foreign, tokens.platform]) for (const route of [`/files/${fileId}`, `/files/${fileId}/content`]) assert.equal((await fetch(base + route, { headers: { Authorization: `Bearer ${actor}` } })).status, 403);
  assert.equal((await request(`/security/case-handlers/${oid(1050)}`, tokens.platform, 'PATCH', { active: false })).status, 200);
  assert.equal((await download(tokens.admin)).status, 403); assert.equal((await request(`/files/${fileId}`, tokens.admin)).status, 403);
  assert.equal((await download(tokens.student)).status, 200);
  assert.equal((await request(`/security/case-handlers/${oid(1050)}`, tokens.platform, 'PATCH', { active: true })).status, 200);
  const original = models.AuditEvent.prototype.save; models.AuditEvent.prototype.save = () => { throw new Error('Synthetic file read audit failure'); };
  try { assert.equal((await download(tokens.admin)).status, 500); assert.equal((await request(`/files/${fileId}`, tokens.admin)).status, 500); }
  finally { models.AuditEvent.prototype.save = original; }
  const audits = await models.AuditEvent.find({ resourceId: fileId }).lean(); assert.ok(audits.some(row => row.action === 'file.read' && row.scope === 'sensitive')); assert.ok(audits.some(row => row.action === 'file.downloaded' && row.scope === 'sensitive')); assert.ok(!JSON.stringify(audits).includes('phase7-case-evidence'));
});

test('each committed result release notifies only its student, with rollback, retry and destination checks', async () => {
  const targets = [['grades', String(oid(1702))], ['assignment-submissions', String(oid(1803))], ['practical-submissions', String(oid(1804))]];
  for (const [resource, id] of targets) {
    let row = await (resource === 'grades' ? models.Grade : resource === 'assignment-submissions' ? models.AssignmentSubmission : models.PracticalSubmission).findById(id).lean();
    const assess = body => request(`/coursework/${resource}/${id}/assessment`, tokens.teacher, 'POST', { expectedVersion: row.version || 0, ...body });
    const draft = await assess({ action: 'draft', marks: 0, feedback: 'SECRET assessment detail' }); assert.equal(draft.status, 200, JSON.stringify(draft.body)); row = draft.body.data;
    assert.equal(await models.CommunicationEvent.countDocuments({ resourceId: id }), 0);
    const original = models.CommunicationEvent.updateOne; models.CommunicationEvent.updateOne = () => { throw new Error('Synthetic release outbox failure'); };
    try { assert.equal((await assess({ action: 'release' })).status, 500); } finally { models.CommunicationEvent.updateOne = original; }
    assert.equal(await models.CommunicationEvent.countDocuments({ resourceId: id }), 0);
    const released = await assess({ action: 'release' }); assert.equal(released.status, 200, JSON.stringify(released.body));
    const event = await models.CommunicationEvent.findOne({ resourceId: id, kind: 'released' }).lean(); assert.ok(event); assert.equal(event.recipients.length, 1);
    await communications.deliverCommunications(); await communications.deliverCommunications();
    const notifications = await models.Notification.find({ eventId: event._id }).lean(); assert.equal(notifications.length, 1);
    assert.ok(!JSON.stringify(notifications).includes('SECRET assessment detail')); assert.equal((await request(`/communications/notifications/${notifications[0]._id}/destination`, resource === 'grades' ? tokens.peer : tokens.student)).status, 200);
    assert.equal((await request(`/communications/notifications/${notifications[0]._id}/destination`, resource === 'grades' ? tokens.student : tokens.peer)).status, 403);
  }
});

test('attendance corrections notify only changed historical roster members after commit, with queue-failure rollback', async () => {
  const policy = { timeZone: 'Asia/Colombo', attendanceWindowHours: 24 }, preview = await request('/academic/setup/preview', tokens.admin, 'POST', policy);
  assert.equal(preview.status, 200, JSON.stringify(preview.body)); assert.equal((await request('/academic/setup/activate', tokens.admin, 'POST', { ...policy, fingerprint: preview.body.data.fingerprint })).status, 200);
  const allocation = await models.TeachingAllocation.findOne({ universityId: oid(1000), lecturerId: oid(1201), classId: oid(1011) }).lean(); assert.ok(allocation);
  const created = await request('/academic/sessions', tokens.teacher, 'POST', { allocationId: String(allocation._id), startsAt: '2026-11-02T09:00:00Z', endsAt: '2026-11-02T10:00:00Z', room: 'Phase 7 attendance room' }); assert.equal(created.status, 201, JSON.stringify(created.body));
  clock = Date.parse('2026-11-02T10:00:00Z');
  assert.equal((await request(`/academic/sessions/${created.body.data._id}/state`, tokens.teacher, 'PATCH', { status: 'held', expectedVersion: created.body.data.version, reason: 'Synthetic class held' })).status, 200);
  let roster = (await request(`/academic/sessions/${created.body.data._id}/roster`, tokens.teacher)).body.data;
  const entries = roster.members.map(row => ({ studentId: row.studentId, status: 'present', remarks: '' }));
  const save = body => request(`/academic/sessions/${created.body.data._id}/roster`, tokens.teacher, 'PUT', { expectedVersion: roster.session.version, entries, ...body });
  assert.equal((await save({})).status, 200); assert.equal(await models.CommunicationEvent.countDocuments({ resourceId: created.body.data._id }), 0);
  roster = (await request(`/academic/sessions/${created.body.data._id}/roster`, tokens.teacher)).body.data;
  entries[0].status = 'late';
  const original = models.CommunicationEvent.updateOne; models.CommunicationEvent.updateOne = () => { throw new Error('Synthetic attendance queue failure'); };
  try { assert.equal((await save({ reason: 'Synthetic correction review' })).status, 500); } finally { models.CommunicationEvent.updateOne = original; }
  const unchanged = await models.SessionAttendance.findOne({ sessionId: created.body.data._id, studentId: entries[0].studentId }).lean(); assert.equal(unchanged.status, 'present');
  assert.equal((await save({ reason: 'Synthetic correction review' })).status, 200);
  const event = await models.CommunicationEvent.findOne({ resourceId: created.body.data._id, kind: 'attendance-corrected' }).lean(); assert.ok(event); assert.equal(event.recipients.length, 1);
  await models.Student.updateOne({ _id: entries[0].studentId }, { $set: { classId: null } });
  try {
    await communications.deliverCommunications(); await communications.deliverCommunications();
    const notification = await models.Notification.findOne({ eventId: event._id }).lean(); assert.ok(notification); assert.equal(await models.Notification.countDocuments({ eventId: event._id }), 1); assert.ok(!`${notification.title} ${notification.message}`.includes('late'));
    const index = [String(oid(1401)), String(oid(1402)), String(oid(1405)), String(oid(1406)), String(oid(1407))].indexOf(String(notification.userId));
    assert.deepEqual((await request(`/communications/notifications/${notification._id}/destination`, cohortTokens[index])).body.data, { path: '/student/attendance' });
  } finally { await models.Student.updateOne({ _id: entries[0].studentId }, { $set: { classId: oid(1011) } }); }
});
