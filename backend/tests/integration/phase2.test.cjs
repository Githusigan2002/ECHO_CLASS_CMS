const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { spawn } = require('node:child_process');
const { smtpInbox } = require('../helpers/smtpInbox.cjs');
let mongoose, fixture, models, db, server, base, admin, platform, inbox;
before(async () => {
  mongoose = (await import('mongoose')).default;
  const guard = await import('../../dist/testing/disposableDatabase.js'), target = guard.disposableTarget();
  await mongoose.connect(target.uri, { dbName: target.database, autoCreate: false, autoIndex: false });
  await guard.requireDisposableMarker(mongoose.connection, target);
  db = mongoose.connection.db;
  fixture = await import('../../dist/testing/phase1Fixtures.js'); models = fixture.fixtureModels;
  await fixture.seedPhase1Fixtures();
  assert.equal(process.env.SMTP_USER, undefined); assert.equal(process.env.SMTP_PASSWORD, undefined);
  inbox = await smtpInbox();
  Object.assign(process.env, { SMTP_HOST: '127.0.0.1', SMTP_PORT: String(inbox.port), SMTP_FROM: 'recovery@example.test', SMTP_ALLOW_INSECURE_TEST: 'true' });
  server = (await import('../../dist/app.js')).createApp().listen(0, '127.0.0.1');
  await once(server, 'listening'); base = `http://127.0.0.1:${server.address().port}/api`;
  admin = (await login(fixture.fixtureUser(1, 'admin'))).body.user.token;
  platform = (await login('super@phase1.example.test')).body.user.token;
});
after(async () => { if (server) await new Promise(resolve => server.close(resolve)); if (inbox) await inbox.close(); if (mongoose) await mongoose.disconnect(); });
const request = async (path, token, method = 'GET', body) => { const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }); return { status: response.status, body: response.headers.get('content-type')?.includes('application/json') ? await response.json() : {} }; };
const login = (email, password) => request('/auth/login', null, 'POST', { identifier: email, password: password || fixture.FIXTURE_PASSWORD });
const oid = n => fixture.fixtureId(n);
test('unmapped legacy identities cannot obtain sessions, 2FA sessions or recovery credentials', async () => {
  // Use a separate socket-derived loopback client so these probes exercise the
  // unchanged production rate limits without exhausting the other journeys.
  const request = (path, token, method = 'GET', body) => new Promise((resolve, reject) => {
    const data = body && JSON.stringify(body);
    const connection = require('node:http').request(base + path, { localAddress: '127.0.0.2', method, headers: { 'Content-Type': 'application/json', ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) } }, response => {
      const chunks = []; response.on('data', chunk => chunks.push(chunk)); response.on('end', () => { try { resolve({ status: response.statusCode, body: JSON.parse(Buffer.concat(chunks).toString()) }); } catch (error) { reject(error); } });
    });
    connection.on('error', reject); connection.end(data || undefined);
  });
  const login = email => request('/auth/login', null, 'POST', { identifier: email, password: fixture.FIXTURE_PASSWORD });
  const auth = await import('../../dist/utils/auth.js');
  const source = await db.collection('users').findOne({ _id: oid(1401) });
  const shapes = [{ role: 'admin', universityId: null }, { role: 'teacher', universityId: oid(1000) }, { role: 'student', universityId: null }, { role: 'super_admin', universityId: oid(1000) }];
  for (let index = 0; index < shapes.length; index++) {
    const _id = oid(9900 + index), email = `unmapped-${index}@phase2.example.test`;
    const resetToken = 'synthetic-reset', otp = '123456', challenge = auth.generate2FATempToken(String(_id), 0);
    const row = { ...source, ...shapes[index], _id, email, username: `unmapped-${index}`, sessionVersion: 0, twoFactorEnabled: true, twoFactorSecret: 'JBSWY3DPEHPK3PXP', twoFactorChallengeHash: auth.hashResetValue(challenge), resetToken: auth.hashResetValue(resetToken), resetTokenExpires: new Date(Date.now() + 60000), resetOtp: auth.hashResetValue(otp), resetOtpExpires: new Date(Date.now() + 60000) };
    await db.collection('users').insertOne(row);
    try {
      assert.equal((await login(email)).status, 403);
      assert.equal((await request('/auth/login-2fa', null, 'POST', { tempToken: challenge, code: '123456' })).status, 401);
      const token = auth.generateToken({ id: String(_id), role: row.role, universityId: row.universityId && String(row.universityId), sessionVersion: 0 });
      assert.ok([401, 403].includes((await request('/auth/me', token)).status));
      assert.equal((await request('/auth/forgot-password', null, 'POST', { email })).status, 202);
      assert.equal((await request('/auth/verify-otp', null, 'POST', { email, otpCode: otp })).status, 400);
      assert.equal((await request('/auth/reset-password', null, 'POST', { email, resetToken, newPassword: fixture.FIXTURE_PASSWORD })).status, 400);
      assert.deepEqual(await db.collection('users').findOne({ _id }), row);
    } finally { await db.collection('users').deleteOne({ _id }); }
  }
});
async function snapshot(studentId = 1501, userId = 1401) { return { user: await db.collection('users').findOne({ _id: oid(userId) }), profile: await db.collection('students').findOne({ _id: oid(studentId) }), audits: await db.collection('auditevents').countDocuments() }; }
async function forcedFailure(model, operation) {
  const save = model.prototype.save;
  model.prototype.save = async function () { throw new Error('INJECTED_PRIVATE_FAILURE'); };
  try { return await operation(); } finally { model.prototype.save = save; }
}
const studentBody = (suffix, extra = {}) => ({ firstName: 'Fixture', lastName: suffix, email: `${suffix}@phase2.example.test`, password: 'Phase2-Only-Password!', studentId: suffix, departmentId: String(oid(1002)), courseId: String(oid(1003)), batchId: String(oid(1004)), classId: String(oid(1011)), ...extra });

test('linked account edit/deactivate/reactivate commits both halves and safe audit events', async () => {
  const path = `/people/students/${oid(1501)}`;
  assert.equal((await request(path, admin, 'PATCH', { firstName: 'Updated', guardianName: 'Fixture guardian' })).status, 200);
  assert.equal((await snapshot()).user.firstName, 'Updated'); assert.equal((await snapshot()).profile.guardianName, 'Fixture guardian');
  assert.equal((await request(path, admin, 'DELETE')).status, 200);
  let row = await snapshot(); assert.equal(row.user.status, 'inactive'); assert.equal(row.profile.status, 'inactive');
  assert.equal((await request(path + '/reactivate', admin, 'PATCH', {})).status, 200);
  row = await snapshot(); assert.equal(row.user.status, 'active'); assert.equal(row.profile.status, 'active');
  assert.ok(row.user.sessionVersion >= 2);
});

test('real transaction rolls back a saved User when profile save fails during edit/deactivate/reactivate', async () => {
  for (const [method, suffix, body] of [['PATCH', '', { firstName: 'Must roll back' }], ['DELETE', '', undefined], ['PATCH', '/reactivate', {}]]) {
    const before = await snapshot();
    const result = await forcedFailure(models.Student, () => request(`/people/students/${oid(1501)}${suffix}`, admin, method, body));
    assert.equal(result.status, 500); assert.ok(!JSON.stringify(result.body).includes('INJECTED_PRIVATE_FAILURE'));
    assert.deepEqual(await snapshot(), before);
  }
});

test('audit persistence failure aborts privileged account, university, maintenance and grant writes', async () => {
  for (const [path, token, method, body, collection, filter] of [
    [`/people/students/${oid(1501)}`, admin, 'PATCH', { firstName: 'Must roll back' }, 'users', { _id: oid(1401) }],
    [`/data/universities/${oid(1000)}`, platform, 'PATCH', { name: 'Must roll back' }, 'universities', { _id: oid(1000) }],
    ['/admin/toggle-maintenance', platform, 'POST', { isMaintenanceMode: true }, 'systemconfigs', { key: 'global' }],
    [`/security/case-handlers/${oid(1050)}`, platform, 'PATCH', { active: true }, 'casehandlergrants', { _id: oid(1050) }],
  ]) {
    const before = await db.collection(collection).findOne(filter);
    const result = await forcedFailure(models.AuditEvent, () => request(path, token, method, body));
    assert.equal(result.status, 500, path); assert.deepEqual(await db.collection(collection).findOne(filter), before, path);
  }
});

test('invalid profile changes and corrupt user links fail before persisting either half', async () => {
  const before = await snapshot();
  assert.equal((await request(`/people/students/${oid(1501)}`, admin, 'PATCH', { firstName: 'No partial save', status: 'INVALID' })).status, 400);
  assert.deepEqual(await snapshot(), before);
  await db.collection('students').updateOne({ _id: oid(1501) }, { $set: { userId: oid(2050) } });
  try {
    assert.equal((await request(`/people/students/${oid(1501)}/reactivate`, admin, 'PATCH', {})).status, 409);
    assert.equal((await db.collection('users').findOne({ _id: oid(2050) })).status, 'active');
  } finally { await db.collection('students').updateOne({ _id: oid(1501) }, { $set: { userId: oid(1401) } }); }
});

test('optional registration index allows missing values and rejects populated tenant duplicates atomically', async () => {
  for (const [suffix, registrationNo] of [['missing-one', undefined], ['missing-two', '  ']]) {
    assert.equal((await request('/people/students', admin, 'POST', studentBody(suffix, { registrationNo }))).status, 201);
    const profile = await db.collection('students').findOne({ studentId: suffix.toUpperCase() }); assert.ok(!('registrationNo' in profile));
  }
  const duplicate = await request('/people/students', admin, 'POST', studentBody('duplicate-reg', { registrationNo: 'reg1' }));
  assert.equal(duplicate.status, 409); assert.equal(await db.collection('users').countDocuments({ email: 'duplicate-reg@phase2.example.test' }), 0);
  assert.equal(await db.collection('students').countDocuments({ registrationNo: 'REG1' }), 2, 'A/B reuse remains valid');
  assert.ok((await db.collection('students').indexes()).some(index => index.name === 'student_registration_populated_unique' && index.unique && index.partialFilterExpression));
});

test('case details require a separate same-tenant handler grant, with immediate revocation and safe summaries', async () => {
  const path = `/data/harassment-reports/${oid(1807)}`;
  const student = (await login(fixture.fixtureUser(1, 'student1'))).body.user.token;
  const peer = (await login(fixture.fixtureUser(1, 'student2'))).body.user.token;
  const lecturer = (await login(fixture.fixtureUser(1, 'lecturer1'))).body.user.token;
  const foreign = (await login(fixture.fixtureUser(2, 'admin'))).body.user.token;
  for (const token of [admin, platform, lecturer, peer, foreign]) assert.equal((await request(path, token)).status, 403);
  assert.deepEqual((await request('/security/case-summary', admin)).body.data, { canReadCases: false, openReports: null });
  assert.equal((await request(`/security/case-handlers/${oid(1050)}`, admin, 'PATCH', { active: true })).status, 403);
  assert.equal((await request(`/security/case-handlers/${oid(1050)}`, platform, 'PATCH', { active: true })).status, 200);
  assert.equal((await request(path, admin)).status, 200); assert.equal((await request(path, foreign)).status, 403);
  const summary = (await request('/security/case-summary', admin)).body.data;
  assert.deepEqual(Object.keys(summary).sort(), ['canReadCases', 'openReports']); assert.equal(summary.openReports, 1);
  assert.equal((await request(`/security/case-handlers/${oid(1050)}`, platform, 'PATCH', { active: false })).status, 200);
  assert.equal((await request(path, admin)).status, 403);
  assert.equal((await request(path, student)).status, 200);
});

test('student own-case submission/read remains available without a profile or class placement', async () => {
  const token = (await login(fixture.fixtureUser(1, 'student1'))).body.user.token;
  const profile = await db.collection('students').findOne({ _id: oid(1501) });
  await db.collection('students').deleteOne({ _id: profile._id });
  try {
    const own = await request(`/data/harassment-reports/${oid(1807)}`, token); assert.equal(own.status, 200); assert.ok(!('adminNotes' in own.body.data));
    assert.equal((await request('/data/harassment-reports', token, 'POST', { category: 'other', subject: 'Own synthetic concern', description: 'Synthetic only', universityId: String(oid(2000)), reportedByUserId: String(oid(2401)) })).status, 201);
    const saved = await db.collection('harassmentreports').findOne({ subject: 'Own synthetic concern' }); assert.equal(String(saved.reportedByUserId), String(oid(1401))); assert.equal(String(saved.universityId), String(oid(1000)));
  } finally { await db.collection('students').insertOne(profile); }
});

test('anonymous feedback details are denied while ordinary feedback remains available to its assigned lecturer', async () => {
  const lecturer = (await login(fixture.fixtureUser(1, 'lecturer1'))).body.user.token;
  const ordinary = await models.Feedback.create({ universityId: oid(1000), subjectId: oid(1021), classId: oid(1011), lecturerId: oid(1201), rating: 4, isAnonymous: false, submittedByUserId: oid(1401), comments: 'Ordinary synthetic feedback' });
  for (const token of [admin, lecturer]) {
    assert.equal((await request(`/data/feedback/${oid(1806)}`, token)).status, 403);
    const response = await request('/data/feedback', token); assert.equal(response.status, 200); assert.ok(response.body.data.every(row => row.isAnonymous === false));
  }
  assert.equal((await request(`/data/feedback/${ordinary._id}`, lecturer)).status, 200);
});

test('logout revokes all issued sessions and outstanding 2FA challenges, rejecting pre-version tokens', async () => {
  const email = fixture.fixtureUser(1, 'student3');
  const first = (await login(email)).body.user.token, second = (await login(email)).body.user.token;
  const totp = await import('otplib'); const secret = totp.generateSecret();
  await db.collection('users').updateOne({ _id: oid(1403) }, { $set: { twoFactorEnabled: true, twoFactorSecret: secret } });
  const challenge = (await login(email)).body.tempToken;
  assert.equal((await request('/auth/logout', first, 'POST', {})).status, 200);
  for (const token of [first, second]) assert.equal((await request('/auth/me', token)).status, 401);
  assert.equal((await request('/auth/login-2fa', null, 'POST', { tempToken: challenge, code: totp.generateSync({ secret }) })).status, 401);
  const jwt = (await import('jsonwebtoken')).default;
  assert.equal((await request('/auth/me', jwt.sign({ id: String(oid(1401)), role: 'student' }, process.env.JWT_SECRET))).status, 401);
});

test('2FA challenge and recovery code concurrent consumption permits exactly one successful login', async () => {
  const email = fixture.fixtureUser(1, 'student4'), auth = await import('../../dist/utils/auth.js'), totp = await import('otplib');
  const secret = totp.generateSecret(), recovery = 'ABCD-EF12';
  await db.collection('users').updateOne({ _id: oid(1404) }, { $set: { twoFactorEnabled: true, twoFactorSecret: secret, twoFactorRecoveryCodes: [auth.hashRecoveryCode(recovery)] } });
  const challenge = (await login(email)).body.tempToken;
  const results = await Promise.all([1, 2].map(() => request('/auth/login-2fa', null, 'POST', { tempToken: challenge, code: recovery })));
  assert.equal(results.filter(result => result.status === 200).length, 1);
  const next = (await login(email)).body.tempToken;
  assert.notEqual((await request('/auth/login-2fa', null, 'POST', { tempToken: next, code: recovery })).status, 200);
  const totpChallenge = (await login(email)).body.tempToken, code = totp.generateSync({ secret });
  assert.equal((await request('/auth/login-2fa', null, 'POST', { tempToken: totpChallenge, code })).status, 200);
  const replayChallenge = (await login(email)).body.tempToken;
  assert.notEqual((await request('/auth/login-2fa', null, 'POST', { tempToken: replayChallenge, code })).status, 200);
});

test('SMTP inbox receives a real code; OTP/reset races and password changes revoke sessions', async () => {
  const email = fixture.fixtureUser(1, 'student2'), initial = (await login(email)).body.user.token;
  assert.equal((await request('/auth/forgot-password', null, 'POST', { email })).status, 202);
  const mail = inbox.messages.findLast(message => message.recipient === email); assert.ok(mail);
  const code = mail.text.match(/verification code is (\d{6})/)?.[1]; assert.ok(code);
  const codes = await Promise.all([1, 2].map(() => request('/auth/verify-otp', null, 'POST', { email, otpCode: code })));
  assert.equal(codes.filter(result => result.status === 200).length, 1);
  const resetToken = codes.find(result => result.status === 200).body.resetToken;
  const resets = await Promise.all([1, 2].map(() => request('/auth/reset-password', null, 'POST', { email, resetToken, newPassword: 'Phase2-New-Password!' })));
  assert.equal(resets.filter(result => result.status === 200).length, 1);
  assert.equal((await request('/auth/me', initial)).status, 401);
  const updated = await login(email, 'Phase2-New-Password!'); assert.equal(updated.status, 200);
  assert.equal((await request('/auth/change-password', updated.body.user.token, 'PATCH', { currentPassword: 'Phase2-New-Password!', newPassword: fixture.FIXTURE_PASSWORD })).status, 200);
  assert.equal((await request('/auth/me', updated.body.user.token)).status, 401); assert.equal((await login(email)).status, 200);
});

test('SMTP failure invalidates its code and never claims delivery; unknown account gets the same response', async () => {
  inbox.reject(true);
  try {
    const email = fixture.fixtureUser(1, 'student2');
    const failed = await request('/auth/forgot-password', null, 'POST', { email });
    const absent = await request('/auth/forgot-password', null, 'POST', { email: 'absent@example.test' });
    assert.deepEqual(failed, absent); assert.equal(failed.status, 202); assert.ok(!/has been sent|delivered/i.test(failed.body.message));
    const row = await db.collection('users').findOne({ email }); assert.ok(!row.resetOtp); assert.ok(!row.resetToken);
  } finally { inbox.reject(false); }
  const host = process.env.SMTP_HOST; delete process.env.SMTP_HOST;
  try { assert.equal((await request('/auth/forgot-password', null, 'POST', { email: 'absent@example.test' })).status, 503); }
  finally { process.env.SMTP_HOST = host; }
});

test('audit scope is protected, contains no credentials/content, and exposes no mutation API', async () => {
  const tenant = await request('/security/audit?universityId=' + oid(2000), admin), global = await request('/security/audit', platform);
  assert.equal(tenant.status, 200); assert.equal(global.status, 200); assert.ok(tenant.body.data.length); assert.ok(global.body.data.length);
  for (const event of [...tenant.body.data, ...global.body.data]) assert.deepEqual(Object.keys(event).sort(), ['_id', 'action', 'actorUserId', 'occurredAt', 'outcome', 'resourceId', 'resourceType']);
  assert.ok(tenant.body.data.every(event => !event.action.startsWith('case.') && !event.action.startsWith('case_handler.')));
  const student = (await login(fixture.fixtureUser(1, 'student1'))).body.user.token;
  assert.equal((await request('/security/audit', student)).status, 403);
  assert.equal((await request('/security/case-audit', admin)).status, 403);
  assert.notEqual((await request('/security/audit', platform, 'POST', { action: 'forged' })).status, 200);
  await assert.rejects(models.AuditEvent.updateOne({}, { $set: { outcome: 'forged' } }), /append-only/);
});

test('public status is minimal/read-only while admin configuration stays protected', async () => {
  const before = await db.collection('systemconfigs').countDocuments();
  const response = await request('/status'); assert.equal(response.status, 200);
  assert.deepEqual(Object.keys(response.body).sort(), ['api', 'database', 'maintenance', 'message', 'success']);
  assert.equal(await db.collection('systemconfigs').countDocuments(), before);
  assert.equal((await request('/admin/system-config')).status, 401); assert.equal((await request('/admin/system-config', admin)).status, 403);
});

test('identity preflight reports cross-field collisions/broken links without changing data or indexes', async () => {
  const { identityPreflight } = await import('../../dist/migrations/identityPreflight.js');
  const before = await db.collection('users').find({}).sort({ _id: 1 }).toArray(), indexes = await db.collection('students').indexes();
  const probe = await db.collection('users').insertOne({ firstName: 'Probe', lastName: 'Identity', email: 'probe@example.test', username: before[0].email, role: 'student', universityId: oid(2000), status: 'active' });
  try {
    const snapshot = await db.collection('users').find({}).sort({ _id: 1 }).toArray();
    const report = await identityPreflight(db); assert.equal(report.applyAllowed, false); assert.ok(report.exceptionCounts['ambiguous-login-identifier']); assert.ok(report.exceptionCounts['missing-compatible-academic-profile']);
    assert.deepEqual(await db.collection('users').find({}).sort({ _id: 1 }).toArray(), snapshot); assert.deepEqual(await db.collection('students').indexes(), indexes);
    assert.ok(!JSON.stringify(report).includes('password'));
  } finally { await db.collection('users').deleteOne({ _id: probe.insertedId }); }
});

test('legacy identity --apply refuses before any connection or write', async () => {
  const child = spawn(process.execPath, ['dist/migrations/normalizeIdentity.js', '--apply'], { env: { ...process.env, MONGODB_URI: 'mongodb://ordinary.invalid/app', IDENTITY_PREFLIGHT_URI: '', IDENTITY_PREFLIGHT_DB: '' }, windowsHide: true, timeout: 15000 });
  let stderr = ''; child.stderr.on('data', value => { stderr += value; });
  const [code, signal] = await once(child, 'exit'); assert.equal(signal, null); assert.equal(code, 1); assert.match(stderr, /apply is disabled/);
});

test('reviewed identity links preflight every mapping, roll back failed batches and preserve subsequent edits', async () => {
  const migration = await import('../../dist/migrations/identityReconciliation.js');
  const student = await db.collection('students').findOne({ _id: oid(1501) }), lecturer = await db.collection('lecturers').findOne({ _id: oid(1201) });
  await db.collection('students').updateOne({ _id: student._id }, { $unset: { userId: 1 } });
  await db.collection('lecturers').updateOne({ _id: lecturer._id }, { $unset: { userId: 1 } });
  const mappings = [{ collection: 'students', profileId: student._id, userId: oid(1401), expectedUserId: null }, { collection: 'lecturers', profileId: lecturer._id, userId: oid(1101), expectedUserId: null }];
  try {
    await assert.rejects(migration.applyReviewedIdentityLinks(mongoose.connection, 'bad-map', [mappings[0], { ...mappings[1], userId: oid(2401) }]), /incompatible/);
    assert.equal((await db.collection('students').findOne({ _id: student._id })).userId, undefined);
    await db.command({ collMod: 'lecturers', validator: { lecturerId: { $ne: 'LEC1' } }, validationLevel: 'strict' });
    try { await assert.rejects(migration.applyReviewedIdentityLinks(mongoose.connection, 'failed-batch', mappings)); }
    finally { await db.command({ collMod: 'lecturers', validator: {} }); }
    assert.equal((await db.collection('students').findOne({ _id: student._id })).userId, undefined);
    assert.equal(await db.collection('_echo_identity_reconciliation').countDocuments({ migrationId: 'failed-batch' }), 0);
    assert.deepEqual(await migration.applyReviewedIdentityLinks(mongoose.connection, 'approved-links', mappings), { changed: 2 });
    assert.deepEqual(await migration.applyReviewedIdentityLinks(mongoose.connection, 'approved-links', mappings), { changed: 0 });
    const linked = await db.collection('students').findOne({ _id: student._id });
    await db.collection('students').updateOne({ _id: student._id }, { $set: { guardianName: 'A later legitimate edit' } });
    await assert.rejects(migration.rollbackReviewedIdentityLinks(mongoose.connection, 'approved-links'), /has changed/);
    assert.equal((await db.collection('students').findOne({ _id: student._id })).guardianName, 'A later legitimate edit');
    await db.collection('students').replaceOne({ _id: student._id }, linked);
    assert.deepEqual(await migration.rollbackReviewedIdentityLinks(mongoose.connection, 'approved-links'), { restored: 2 });
    assert.deepEqual(await migration.rollbackReviewedIdentityLinks(mongoose.connection, 'approved-links'), { restored: 0 });
    assert.equal((await db.collection('students').findOne({ _id: student._id })).userId, undefined);
  } finally {
    await db.collection('students').replaceOne({ _id: student._id }, student);
    await db.collection('lecturers').replaceOne({ _id: lecturer._id }, lecturer);
  }
});

test('expired recovery values and suspended universities cannot complete password recovery', async () => {
  const auth = await import('../../dist/utils/auth.js'), email = fixture.fixtureUser(2, 'student2');
  const row = await db.collection('users').findOne({ email });
  try {
    await db.collection('users').updateOne({ _id: row._id }, { $set: { resetOtp: auth.hashResetValue('123456'), resetOtpExpires: new Date(0), resetToken: auth.hashResetValue('expired'), resetTokenExpires: new Date(0) } });
    assert.equal((await request('/auth/verify-otp', null, 'POST', { email, otpCode: '123456' })).status, 400);
    assert.equal((await request('/auth/reset-password', null, 'POST', { email, resetToken: 'expired', newPassword: 'Must-Not-Be-Saved!' })).status, 400);
    await db.collection('universities').updateOne({ _id: oid(2000) }, { $set: { status: 'suspended' } });
    await db.collection('users').updateOne({ _id: row._id }, { $set: { resetOtpExpires: new Date(Date.now() + 60000), resetTokenExpires: new Date(Date.now() + 60000) } });
    assert.equal((await request('/auth/verify-otp', null, 'POST', { email, otpCode: '123456' })).status, 400);
    assert.equal((await request('/auth/reset-password', null, 'POST', { email, resetToken: 'expired', newPassword: 'Must-Not-Be-Saved!' })).status, 400);
    assert.equal((await db.collection('users').findOne({ _id: row._id })).password, row.password);
  } finally { await db.collection('users').replaceOne({ _id: row._id }, row); await db.collection('universities').updateOne({ _id: oid(2000) }, { $set: { status: 'active' } }); }
});

test('administrator credential reset revokes sessions/challenges and audit failures preserve usable reset state', async () => {
  const auth = await import('../../dist/utils/auth.js'), user = await db.collection('users').findOne({ _id: oid(1404) });
  const token = auth.generateToken({ id: String(user._id), role: user.role, universityId: String(user.universityId), sessionVersion: user.sessionVersion || 0 });
  const challenge = auth.generate2FATempToken(String(user._id), user.sessionVersion || 0);
  await db.collection('users').updateOne({ _id: user._id }, { $set: { twoFactorChallengeHash: auth.hashResetValue(challenge) } });
  assert.equal((await request(`/people/students/${oid(1504)}`, admin, 'PATCH', { password: 'Admin-Reset-Password!' })).status, 200);
  assert.equal((await request('/auth/me', token)).status, 401);
  assert.equal((await request('/auth/login-2fa', null, 'POST', { tempToken: challenge, code: '123456' })).status, 401);
  await db.collection('users').updateOne({ _id: user._id }, { $set: { resetToken: auth.hashResetValue('fixture-reset'), resetTokenExpires: new Date(Date.now() + 60000) } });
  const before = await db.collection('users').findOne({ _id: user._id });
  const result = await forcedFailure(models.AuditEvent, () => request('/auth/reset-password', null, 'POST', { email: user.email, resetToken: 'fixture-reset', newPassword: fixture.FIXTURE_PASSWORD }));
  assert.equal(result.status, 500); assert.deepEqual(await db.collection('users').findOne({ _id: user._id }), before);
});

test('existing users without session-version fields can sign in and acquire revocable versioned sessions', async () => {
  await db.collection('users').updateOne({ _id: oid(1401) }, { $unset: { sessionVersion: 1 } });
  const result = await login(fixture.fixtureUser(1, 'student1')); assert.equal(result.status, 200);
  const token = result.body.user.token; assert.equal((await request('/auth/me', token)).status, 200);
  assert.equal((await request('/auth/logout', token, 'POST', {})).status, 200);
  assert.equal((await request('/auth/me', token)).status, 401);
  assert.equal((await db.collection('users').findOne({ _id: oid(1401) })).sessionVersion, 1);
  await db.collection('users').updateOne({ _id: oid(1401) }, { $unset: { twoFactorEnabled: 1 } });
  const auth = await import('../../dist/utils/auth.js'), totp = await import('otplib');
  const versioned = auth.generateToken({ id: String(oid(1401)), role: 'student', universityId: String(oid(1000)), sessionVersion: 1 });
  const setup = await request('/auth/2fa/setup', versioned, 'POST', {}); assert.equal(setup.status, 200);
  assert.equal((await request('/auth/2fa/enable', versioned, 'POST', { code: totp.generateSync({ secret: setup.body.data.secret }) })).status, 200);
});
