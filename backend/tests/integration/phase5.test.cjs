const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createHash, randomBytes } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
let mongoose, fixture, models, server, base, tokens, store, allocation, uploaded;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const bytes = Buffer.from('Phase 5 synthetic coursework. No real student data.\n');
const oid = number => fixture.fixtureId(number);
async function request(route, token, method = 'GET', body, raw = false) {
  // Legacy file regressions now send the required current coursework version.
  if (method === 'PATCH' && /^\/data\/(assignment-submissions|practical-submissions|resources)\//.test(route) && body && body.expectedVersion === undefined) {
    const current = await request(route, token); if (current.status === 200) body = { ...body, expectedVersion: current.body.data.version };
  }
  const response = await fetch(base + route, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': raw ? 'application/octet-stream' : 'application/json' } : {}) }, ...(body ? { body: raw ? new Uint8Array(body) : JSON.stringify(body) } : {}) });
  const content = await response.arrayBuffer();
  return { status: response.status, headers: response.headers, bytes: Buffer.from(content), body: response.headers.get('content-type')?.includes('application/json') ? JSON.parse(Buffer.from(content).toString()) : null };
}
async function intent(token = tokens.student, resource = 'assignment-submissions', context = { assignmentId: String(oid(1800)) }, data = bytes, name = 'work.txt', extra = {}) {
  return request('/files/intents', token, 'POST', { resource, ...context, name, size: data.length, sha256: hash(data), requestKey: randomBytes(16).toString('hex'), ...extra });
}
async function ready(token = tokens.student, resource, context, data = bytes, name = 'work.txt') {
  const created = await intent(token, resource, context, data, name); assert.equal(created.status, 201, JSON.stringify(created.body));
  const uploaded = await request(`/files/${created.body.data._id}/content`, token, 'PUT', data, true);
  assert.equal(uploaded.status, 200, JSON.stringify(uploaded.body)); assert.equal(uploaded.body.data.state, 'ready'); return uploaded.body.data;
}
before(async () => {
  mongoose = (await import('mongoose')).default;
  const guard = await import('../../dist/testing/disposableDatabase.js'), target = guard.disposableTarget();
  await mongoose.connect(target.uri, { dbName: target.database, autoCreate: false, autoIndex: false }); await guard.requireDisposableMarker(mongoose.connection, target);
  fixture = await import('../../dist/testing/phase1Fixtures.js'); models = fixture.fixtureModels; await fixture.seedPhase1Fixtures();
  store = await (await import('../../dist/services/privateFileStore.js')).privateObjectStore();
  const app = (await import('../../dist/app.js')).createApp(); server = app.listen(0, '127.0.0.1'); await once(server, 'listening'); base = `http://127.0.0.1:${server.address().port}/api`;
  tokens = {};
  for (const [role, email] of Object.entries({ admin: 'admin.a', teacher: 'lecturer1.a', teacher2: 'lecturer2.a', student: 'student1.a', peer: 'student2.a', otherClass: 'student3.a', foreign: 'admin.b', platform: 'super' })) {
    const result = await request('/auth/login', null, 'POST', { identifier: `${email}@phase1.example.test`, password: fixture.FIXTURE_PASSWORD }); assert.equal(result.status, 200); tokens[role] = result.body.user.token;
  }
  const preview = await request('/academic/setup/preview', tokens.admin, 'POST', { timeZone: 'Asia/Colombo', attendanceWindowHours: 24 }); assert.equal(preview.status, 200);
  const activation = await request('/academic/setup/activate', tokens.admin, 'POST', { timeZone: 'Asia/Colombo', attendanceWindowHours: 24, fingerprint: preview.body.data.fingerprint }); assert.equal(activation.status, 200, JSON.stringify(activation.body));
  allocation = await models.TeachingAllocation.findOne({ universityId: oid(1000), lecturerId: oid(1201) }).lean();
});
after(async () => { if (server) await new Promise(resolve => server.close(resolve)); if (mongoose) await mongoose.disconnect(); });

test('M08 additive deployment rehearses apply, repeat no-op and pre-use rollback without changing parent BSON', async () => {
  const core = require('../../scripts/phase5-index-core.cjs'), db = mongoose.connection.db;
  const before = await db.collection('assignmentsubmissions').find({}, { raw: true }).toArray();
  const plan = await core.inspect(db); assert.equal(plan.alreadyApplied, false);
  const Collection = db.collection('auditevents').constructor, insert = Collection.prototype.insertOne;
  Collection.prototype.insertOne = function (...args) { if (this.collectionName === 'auditevents') throw new Error('Synthetic migration audit failure'); return insert.apply(this, args); };
  try { await assert.rejects(core.apply(db, plan), /Synthetic migration audit failure/); } finally { Collection.prototype.insertOne = insert; }
  await assert.rejects(core.inspect(db), /partial Phase 5/); await core.rollback(db);
  assert.equal((await core.apply(db, await core.inspect(db))).noOp, false); assert.equal((await core.apply(db, plan)).noOp, true);
  assert.equal((await core.rollback(db)).noOp, false); assert.equal((await core.rollback(db)).noOp, true);
  assert.deepEqual(await db.collection('assignmentsubmissions').find({}, { raw: true }).toArray(), before);
  assert.equal((await core.apply(db, await core.inspect(db))).noOp, false);
});

test('file routes reject anonymous, platform, wrong role, foreign target and unassigned teacher uploads', async () => {
  const payload = { resource: 'assignment-submissions', assignmentId: String(oid(1800)), name: 'work.txt', size: bytes.length, sha256: hash(bytes), requestKey: randomBytes(16).toString('hex') };
  assert.equal((await request('/files/intents', null, 'POST', payload)).status, 401);
  for (const token of [tokens.platform, tokens.admin, tokens.teacher, tokens.otherClass, tokens.foreign]) assert.equal((await request('/files/intents', token, 'POST', payload)).status, 403);
  assert.equal((await intent(tokens.student, 'resources', { classId: String(oid(1011)), subjectId: String(oid(1021)), lecturerId: String(oid(1201)) })).status, 403);
  assert.equal((await intent(tokens.teacher2, 'resources', { classId: String(oid(1011)), subjectId: String(oid(1021)) })).status, 403);
  assert.equal((await intent(tokens.student, 'assignment-submissions', { assignmentId: { $ne: null } })).status, 400);
});

test('upload intent replay is stable and changed content/target cannot reuse a request key', async () => {
  const requestKey = randomBytes(16).toString('hex');
  const first = await intent(tokens.student, undefined, undefined, bytes, 'work.txt', { requestKey });
  const again = await intent(tokens.student, undefined, undefined, bytes, 'work.txt', { requestKey });
  assert.equal(first.status, 201); assert.equal(again.body.data._id, first.body.data._id);
  assert.equal(await models.PrivateFile.countDocuments({ requestKey }), 1);
  assert.equal((await intent(tokens.student, undefined, undefined, Buffer.from('different'), 'work.txt', { requestKey })).status, 409);
  assert.equal((await intent(tokens.student, 'practical-submissions', { practicalExerciseId: String(oid(1802)) }, bytes, 'work.txt', { requestKey })).status, 409);
  const view = JSON.stringify(first.body);
  for (const secret of ['objectKey', 'storeId', 'sha256', 'ownerUserId', 'context', 'requestKey', 'lease']) assert.ok(!view.includes(`"${secret}"`));
});

test('concurrent intent retries persist exactly one upload identity', async () => {
  const requestKey = randomBytes(16).toString('hex');
  const results = await Promise.all([1, 2].map(() => intent(tokens.peer, undefined, undefined, bytes, 'concurrent.txt', { requestKey })));
  assert.ok(results.every(result => result.status === 201), JSON.stringify(results));
  assert.equal(results[0].body.data._id, results[1].body.data._id); assert.equal(await models.PrivateFile.countDocuments({ requestKey }), 1);
});

test('names, sizes, extensions, checksum and raw content type are checked before an upload becomes usable', async () => {
  for (const name of ['../work.txt', 'C:\\work.txt', 'bad\r\nheader.txt', 'CON.txt', 'hidden.exe', 'page.html', 'work.txt ']) assert.ok([400, 415].includes((await intent(tokens.student, undefined, undefined, bytes, name)).status));
  for (const size of [0, -1, 10 * 1024 * 1024 + 1]) assert.equal((await intent(tokens.student, undefined, undefined, bytes, 'work.txt', { size })).status, 413);
  const created = await intent(); const id = created.body.data._id;
  assert.equal((await request(`/files/${id}/content`, tokens.student, 'PUT', { fake: 'JSON' })).status, 415);
  assert.equal((await request(`/files/${id}/content`, tokens.student, 'PUT', Buffer.from('short'), true)).status, 400);
  assert.equal((await models.PrivateFile.findById(id)).state, 'pending');
  uploaded = (await request(`/files/${id}/content`, tokens.student, 'PUT', bytes, true)).body.data;
  assert.equal(uploaded.state, 'ready');
});

test('actual antivirus-scanned bytes persist outside MongoDB and upload completion is idempotent', async () => {
  const file = await models.PrivateFile.findById(uploaded._id).select('+objectKey +sha256 +storeId').lean();
  assert.equal(file.scanner, process.env.TEST_CLAMAV_DATABASE ? 'clamav-fixture-signatures' : process.env.FILE_SCANNER_KIND); assert.ok(file.scannedAt); assert.equal(file.sha256, hash(bytes));
  assert.ok((await store.read(file.objectKey)).equals(bytes)); assert.ok(!Object.hasOwn(file, 'bytes'));
  assert.equal((await request(`/files/${file._id}/content`, tokens.student, 'GET')).status, 403);
  assert.equal((await request(`/files/${file._id}/content`, tokens.student, 'PUT', bytes, true)).status, 200);
  assert.equal(await models.AuditEvent.countDocuments({ action: 'file.scanned', resourceId: file._id }), 1);
});

test('whole parent attachment is transactional and downloaded bytes match the scanned object', async () => {
  const attached = await request(`/data/assignment-submissions/${oid(1803)}`, tokens.student, 'PATCH', { fileIds: [uploaded._id], marks: 100 });
  assert.equal(attached.status, 200, JSON.stringify(attached.body)); assert.equal(attached.body.data.marks, undefined);
  const content = await request(`/files/${uploaded._id}/content`, tokens.student);
  assert.equal(content.status, 200); assert.ok(content.bytes.equals(bytes));
  assert.equal(content.headers.get('cache-control'), 'no-store'); assert.equal(content.headers.get('x-content-type-options'), 'nosniff'); assert.match(content.headers.get('content-disposition'), /^attachment;/); assert.equal(content.headers.get('content-type'), 'application/octet-stream');
  assert.equal((await models.PrivateFile.findById(uploaded._id)).state, 'attached');
  await assert.rejects(require('../../scripts/phase5-index-core.cjs').rollback(mongoose.connection.db), /already in use/);
});

test('guessed IDs/keys, peer students, foreign tenants, unassigned lecturers and platform admins cannot retrieve objects', async () => {
  for (const token of [null, tokens.peer, tokens.foreign, tokens.teacher2, tokens.platform]) assert.equal((await request(`/files/${uploaded._id}/content`, token)).status, token ? 403 : 401);
  assert.equal((await request(`/files/${oid(999999)}/content`, tokens.student)).status, 403);
  const file = await models.PrivateFile.findById(uploaded._id).select('+objectKey').lean();
  assert.equal((await request(`/files/${file.objectKey}/content`, tokens.student)).status, 400);
  assert.equal((await request(`/uploads/${file.objectKey}`, tokens.student)).status, 404);
  assert.equal((await request(`/files/${uploaded._id}/content`, tokens.teacher)).status, 200);
});

test('malformed, mismatched and active files never become ready attachments', async () => {
  const { PDFDocument } = require('pdf-lib'); const document = await PDFDocument.create(); document.addPage(); document.addJavaScript('unsafe', 'app.alert("fixture")');
  for (const [name, data] of [['wrong.pdf', bytes], ['wrong.png', Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])], ['wrong.jpg', Buffer.from([255, 216, 255])], ['wrong.txt', Buffer.from([0xff, 0xfe, 0])], ['active.pdf', Buffer.from(await document.save())]]) {
    const created = await intent(tokens.peer, undefined, undefined, data, name); assert.equal(created.status, 201);
    const result = await request(`/files/${created.body.data._id}/content`, tokens.peer, 'PUT', data, true); assert.equal(result.status, 422, name + JSON.stringify(result.body));
    assert.equal((await models.PrivateFile.findById(created.body.data._id)).state, 'rejected');
    assert.equal((await request('/data/assignment-submissions', tokens.peer, 'POST', { assignmentId: String(oid(1800)), fileIds: [created.body.data._id] })).status, 403);
  }
});

test('valid PDF, PNG and JPEG files are parsed, scanned and preserved byte-for-byte', async () => {
  const { PDFDocument } = require('pdf-lib'), sharp = require('sharp'); const pdf = await PDFDocument.create(); pdf.addPage();
  const samples = [['clean.pdf', Buffer.from(await pdf.save())], ['clean.png', await sharp({ create: { width: 2, height: 2, channels: 3, background: '#112233' } }).png().toBuffer()], ['clean.jpg', await sharp({ create: { width: 2, height: 2, channels: 3, background: '#112233' } }).jpeg().toBuffer()]];
  for (const [name, data] of samples) { const result = await ready(tokens.peer, undefined, undefined, data, name); const row = await models.PrivateFile.findById(result._id).select('+objectKey').lean(); assert.ok((await store.read(row.objectKey)).equals(data)); }
});

test('the standard harmless antivirus test sample cannot become an attachment', async () => {
  const sample = Buffer.from(['X5O!P%@AP[4\\PZX54(P^)7CC)7}$', 'EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'].join(''));
  const created = await intent(tokens.peer, undefined, undefined, sample, 'antivirus-probe.txt'); assert.equal(created.status, 201);
  const result = await request(`/files/${created.body.data._id}/content`, tokens.peer, 'PUT', sample, true);
  assert.ok([422, 503].includes(result.status), JSON.stringify(result.body));
  assert.notEqual((await models.PrivateFile.findById(created.body.data._id)).state, 'ready');
  assert.equal((await request('/data/assignment-submissions', tokens.peer, 'POST', { assignmentId: String(oid(1800)), fileIds: [created.body.data._id] })).status, 403);
});

test('scanner outages fail closed, remove staged bytes and permit a safe retry of the same intent', async () => {
  const created = await intent(tokens.peer, undefined, undefined, bytes, 'retry-scanner.txt'), id = created.body.data._id;
  const original = process.env.FILE_SCANNER_PATH; process.env.FILE_SCANNER_PATH = path.resolve('node_modules/.cache/missing/MpCmdRun.exe');
  try { assert.equal((await request(`/files/${id}/content`, tokens.peer, 'PUT', bytes, true)).status, 503); } finally { process.env.FILE_SCANNER_PATH = original; }
  const row = await models.PrivateFile.findById(id).select('+objectKey').lean(); assert.equal(row.state, 'pending');
  await assert.rejects(store.read(row.objectKey));
  assert.equal((await request(`/files/${id}/content`, tokens.peer, 'PUT', bytes, true)).status, 200);
});

test('scan audit failure rolls back readiness and the university lock; retry records one successful scan', async () => {
  const created = await intent(tokens.peer, undefined, undefined, bytes, 'retry-audit.txt'), id = created.body.data._id;
  const before = (await models.University.findById(oid(1000)).lean()).__v, save = models.AuditEvent.prototype.save;
  models.AuditEvent.prototype.save = function (...args) { if (this.action === 'file.scanned') throw new Error('synthetic audit failure'); return save.apply(this, args); };
  try { assert.equal((await request(`/files/${id}/content`, tokens.peer, 'PUT', bytes, true)).status, 503); } finally { models.AuditEvent.prototype.save = save; }
  assert.equal((await models.PrivateFile.findById(id)).state, 'pending'); assert.equal((await models.University.findById(oid(1000)).lean()).__v, before);
  assert.equal(await models.AuditEvent.countDocuments({ resourceId: id, action: 'file.scanned' }), 0);
  assert.equal((await request(`/files/${id}/content`, tokens.peer, 'PUT', bytes, true)).status, 200);
});

test('parent audit failure cannot consume a ready upload or partially replace previous work', async () => {
  const file = await ready(tokens.student, undefined, undefined, bytes, 'atomic-replacement.txt');
  const before = await models.AssignmentSubmission.findById(oid(1803)).lean(), save = models.AuditEvent.prototype.save;
  models.AuditEvent.prototype.save = function (...args) { if (this.action === 'assignment-submissions.updated') throw new Error('synthetic parent audit failure'); return save.apply(this, args); };
  try { assert.equal((await request(`/data/assignment-submissions/${oid(1803)}`, tokens.student, 'PATCH', { fileIds: [file._id] })).status, 500); } finally { models.AuditEvent.prototype.save = save; }
  assert.equal((await models.PrivateFile.findById(file._id)).state, 'ready'); assert.deepEqual(await models.AssignmentSubmission.findById(oid(1803)).lean(), before);
  assert.equal((await request(`/data/assignment-submissions/${oid(1803)}`, tokens.student, 'PATCH', { fileIds: [file._id] })).status, 200);
  assert.equal((await request(`/files/${uploaded._id}/content`, tokens.student)).status, 403);
  assert.equal((await models.PrivateFile.findById(uploaded._id)).state, 'attached');
});

test('a private file cannot be bound to another purpose, task, owner or two concurrent parents', async () => {
  const file = await ready(tokens.peer, 'harassment-reports', {}, bytes, 'case-evidence.txt');
  const make = subject => request('/data/harassment-reports', tokens.peer, 'POST', { category: 'other', subject, description: 'Synthetic only', fileIds: [file._id] });
  const results = await Promise.all([make('Concurrent case one'), make('Concurrent case two')]);
  assert.deepEqual(results.map(result => result.status).sort(), [201, 403]);
  assert.equal(await models.HarassmentReport.countDocuments({ fileIds: file._id }), 1);
  assert.equal((await request(`/data/practical-submissions/${oid(1804)}`, tokens.student, 'PATCH', { fileIds: [file._id] })).status, 403);
  assert.equal((await request(`/data/assignment-submissions/${oid(1803)}`, tokens.student, 'PATCH', { fileIds: [file._id] })).status, 403);
});

test('case files require the reporter or a current handler grant and downloads append a redacted sensitive audit', async () => {
  const row = await models.HarassmentReport.findOne({ fileIds: { $exists: true } }).lean(), id = String(row.fileIds[0]);
  assert.equal((await request(`/files/${id}/content`, tokens.admin)).status, 403);
  await models.CaseHandlerGrant.create({ universityId: oid(1000), userId: oid(1050), grantedByUserId: oid(1), active: true });
  assert.equal((await request(`/files/${id}/content`, tokens.admin)).status, 200);
  const audit = await models.AuditEvent.findOne({ resourceId: id, action: 'file.downloaded' }).lean(); assert.equal(audit.scope, 'sensitive'); assert.ok(!JSON.stringify(audit).includes('case-evidence'));
  await models.CaseHandlerGrant.updateOne({ userId: oid(1050) }, { $set: { active: false } });
  assert.equal((await request(`/files/${id}/content`, tokens.admin)).status, 403);
  await models.HarassmentReport.updateOne({ _id: row._id }, { $set: { status: 'under_review' } });
  assert.equal((await intent(tokens.peer, 'harassment-reports', { recordId: String(row._id) })).status, 403);
});

test('legacy URLs are hidden but preserved, direct private URL editing is rejected, and valid public links remain separate', async () => {
  const original = await models.AssignmentSubmission.findById(oid(1803)).lean();
  const result = await request(`/data/assignment-submissions/${oid(1803)}`, tokens.student);
  assert.equal(result.body.data.fileUrl, undefined); assert.equal(result.body.data.legacyFileCount, 1); assert.equal((await models.AssignmentSubmission.findById(oid(1803)).lean()).fileUrl, original.fileUrl);
  assert.equal((await request(`/data/assignment-submissions/${oid(1803)}`, tokens.student, 'PATCH', { fileUrl: 'https://unverified.example/private' })).status, 400);
  assert.equal((await request('/data/harassment-reports', tokens.peer, 'POST', { category: 'other', subject: 'Bad URL', description: 'Synthetic', evidenceUrls: ['https://unverified.example/evidence'] })).status, 400);
  assert.equal((await request(`/data/resources/${oid(1805)}`, tokens.teacher, 'PATCH', { externalUrl: 'javascript:alert(1)' })).status, 400);
  assert.equal((await request(`/data/resources/${oid(1805)}`, tokens.teacher, 'PATCH', { externalUrl: 'https://example.test/public-lesson' })).status, 200);
});

test('cancellation and expiry block attachment and cleanup removes only marker-owned expired unattached objects', async () => {
  const file = await ready(tokens.peer, undefined, undefined, bytes, 'orphan.txt');
  assert.equal((await request(`/files/${file._id}`, tokens.peer, 'DELETE')).status, 200);
  assert.equal((await request(`/files/${file._id}`, tokens.peer, 'DELETE')).status, 200);
  assert.equal((await request('/data/assignment-submissions', tokens.peer, 'POST', { assignmentId: String(oid(1800)), fileIds: [file._id] })).status, 403);
  const expired = await ready(tokens.peer, undefined, undefined, bytes, 'expired.txt');
  await models.PrivateFile.updateMany({ _id: { $in: [file._id, expired._id, uploaded._id] } }, { $set: { expiresAt: new Date('2000-01-01') } });
  assert.equal((await request('/data/assignment-submissions', tokens.peer, 'POST', { assignmentId: String(oid(1800)), fileIds: [expired._id] })).status, 403);
  const cleanup = (await import('../../dist/services/privateFileCleanup.js')).cleanupPrivateFiles;
  const dry = await cleanup(); assert.ok(dry.eligible >= 2); assert.equal((await models.PrivateFile.findById(file._id)).state, 'cancelled');
  const result = await cleanup(true); assert.equal(result.failures, 0); assert.ok(result.deleted >= 2);
  for (const id of [file._id, expired._id]) { const row = await models.PrivateFile.findById(id).select('+objectKey').lean(); assert.equal(row.state, 'deleted'); await assert.rejects(store.read(row.objectKey)); }
  assert.equal((await models.PrivateFile.findById(uploaded._id)).state, 'attached');
  assert.equal((await cleanup(true)).deleted, 0);
});

test('tampering or a missing original storage instance fails download without exposing bytes', async () => {
  const file = await ready(tokens.student, undefined, undefined, bytes, 'integrity.txt');
  assert.equal((await request(`/data/assignment-submissions/${oid(1803)}`, tokens.student, 'PATCH', { fileIds: [file._id] })).status, 200);
  const row = await models.PrivateFile.findById(file._id).select('+objectKey').lean(); await fs.writeFile(await store.localPath(row.objectKey), Buffer.from('tampered'));
  assert.equal((await request(`/files/${file._id}/content`, tokens.student)).status, 503);
  await fs.writeFile(await store.localPath(row.objectKey), bytes);
  const id = process.env.PRIVATE_FILES_STORE_ID; process.env.PRIVATE_FILES_STORE_ID = '0'.repeat(64);
  try { assert.equal((await request(`/files/${file._id}/content`, tokens.student)).status, 503); } finally { process.env.PRIVATE_FILES_STORE_ID = id; }
});

test('graded submissions remain downloadable but cannot acquire or replace files', async () => {
  await models.AssignmentSubmission.updateOne({ _id: oid(1803) }, { $set: { status: 'graded' } });
  const row = await models.AssignmentSubmission.findById(oid(1803)).lean();
  assert.equal((await request(`/files/${row.fileIds[0]}/content`, tokens.student)).status, 200);
  assert.equal((await intent(tokens.student, 'assignment-submissions', { recordId: String(oid(1803)) })).status, 409);
  assert.equal((await request(`/data/assignment-submissions/${oid(1803)}`, tokens.student, 'PATCH', { fileIds: [] })).status, 409);
});

test('learning-file reads immediately reflect publication, class placement and teaching-allocation revocation', async () => {
  const file = await ready(tokens.teacher, 'resources', { recordId: String(oid(1805)) }, bytes, 'lesson.txt');
  assert.equal((await request(`/data/resources/${oid(1805)}`, tokens.teacher, 'PATCH', { fileIds: [file._id] })).status, 200);
  assert.equal((await request(`/files/${file._id}/content`, tokens.peer)).status, 200);
  await models.LearningResource.updateOne({ _id: oid(1805) }, { $set: { isPublished: false } });
  assert.equal((await request(`/files/${file._id}/content`, tokens.peer)).status, 403);
  await models.LearningResource.updateOne({ _id: oid(1805) }, { $set: { isPublished: true } });
  await models.Student.updateOne({ _id: oid(1502) }, { $set: { classId: oid(1012) } });
  assert.equal((await request(`/files/${file._id}/content`, tokens.peer)).status, 403);
  await models.Student.updateOne({ _id: oid(1502) }, { $set: { classId: oid(1011) } });
  assert.equal((await request(`/data/resources/${oid(1805)}`, tokens.teacher, 'DELETE')).status, 409);
  assert.equal((await request(`/academic/allocations/${allocation._id}/revoke`, tokens.admin, 'POST', { reason: 'Synthetic handover.' })).status, 200);
  assert.equal((await request(`/files/${file._id}/content`, tokens.teacher)).status, 403);
  assert.equal((await request(`/files/${file._id}/content`, tokens.admin)).status, 200);
});
