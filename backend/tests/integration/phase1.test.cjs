const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomBytes } = require('node:crypto');
const { spawn } = require('node:child_process');
let mongoose, guard, fixture, target, server, base;
before(async () => {
  mongoose = (await import('mongoose')).default;
  guard = await import('../../dist/testing/disposableDatabase.js');
  target = guard.disposableTarget();
  await mongoose.connect(target.uri, { dbName: target.database, autoCreate: false, autoIndex: false });
  await guard.requireDisposableMarker(mongoose.connection, target);
  assert.ok((await mongoose.connection.db.admin().command({ hello: 1 })).setName, 'Real transaction-capable replica set required');
  fixture = await import('../../dist/testing/phase1Fixtures.js');
  await fixture.seedPhase1Fixtures();
  server = (await import('../../dist/app.js')).createApp().listen(0, '127.0.0.1');
  await once(server, 'listening'); base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => { if (server) await new Promise(resolve => server.close(resolve)); if (mongoose) await mongoose.disconnect(); });
const request = async (path, token, method = 'GET', body) => { const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }); return { status: response.status, body: await response.json() }; };
async function login(email, password = fixture.FIXTURE_PASSWORD) { return request('/auth/login', null, 'POST', { identifier: email, password }); }

test('A/B fixture rerun retains IDs, edits and unrelated records with no duplicate accounts', async () => {
  const db = mongoose.connection.db;
  const before = await db.collection('users').find({}).sort({ _id: 1 }).toArray();
  await db.collection('users').updateOne({ _id: fixture.fixtureId(1401) }, { $set: { phone: 'retained edit' } });
  await db.collection('phase1_unrelated').insertOne({ sentinel: 'retain' });
  await fixture.seedPhase1Fixtures();
  const after = await db.collection('users').find({}).sort({ _id: 1 }).toArray();
  assert.deepEqual(after.map(x => String(x._id)), before.map(x => String(x._id)));
  assert.equal(after.find(x => String(x._id) === String(fixture.fixtureId(1401))).phone, 'retained edit');
  assert.equal(await db.collection('phase1_unrelated').countDocuments(), 1);
  assert.equal(await db.collection('students').countDocuments(), 8);
  assert.equal(await db.collection('lecturers').countDocuments(), 4);
});

test('actual MongoDB transaction abort rolls back both user and academic profile writes', async () => {
  const db = mongoose.connection.db, session = await mongoose.startSession();
  try { await assert.rejects(session.withTransaction(async () => {
    await db.collection('users').insertOne({ _id: fixture.fixtureId(9901), email: 'rollback@phase1.example.test' }, { session });
    await db.collection('students').insertOne({ _id: fixture.fixtureId(9902), userId: fixture.fixtureId(9901), universityId: fixture.fixtureId(1000), studentId: 'ROLLBACK', registrationNo: 'ROLLBACK' }, { session });
    throw new Error('forced rollback');
  }), /forced rollback/); } finally { await session.endSession(); }
  assert.equal(await db.collection('users').countDocuments({ _id: fixture.fixtureId(9901) }), 0);
  assert.equal(await db.collection('students').countDocuments({ _id: fixture.fixtureId(9902) }), 0);
});

test('all four roles sign in through real persisted central accounts; inactive and suspended accounts fail', async () => {
  for (const email of ['super@phase1.example.test', fixture.fixtureUser(1, 'admin'), fixture.fixtureUser(1, 'lecturer1'), fixture.fixtureUser(1, 'student1')]) assert.equal((await login(email)).status, 200);
  assert.equal((await login(fixture.fixtureUser(1, 'inactive'))).status, 403);
  assert.equal((await login('admin.suspended@phase1.example.test')).status, 403);
});

test('real tenant and ownership queries deny foreign IDs, peer grades and unassigned lecturer work', async () => {
  const admin = (await login(fixture.fixtureUser(1, 'admin'))).body.user.token;
  const student = (await login(fixture.fixtureUser(1, 'student1'))).body.user.token;
  const lecturer = (await login(fixture.fixtureUser(1, 'lecturer2'))).body.user.token;
  const directory = await request('/people/students', admin);
  assert.equal(directory.body.data.length, 4); assert.ok(directory.body.data.every(row => row.universityId === String(fixture.fixtureId(1000))));
  assert.equal((await request(`/people/students/${fixture.fixtureId(2501)}`, admin)).status, 403);
  assert.equal((await request(`/data/grades/${fixture.fixtureId(1703)}`, student)).status, 403);
  assert.equal((await request(`/data/assignments/${fixture.fixtureId(1800)}`, lecturer)).status, 403);
  const grades = await request('/data/grades', student);
  assert.equal(grades.body.data.length, 1); assert.equal(grades.body.data[0].status, 'published');
  assert.equal((await request('/data/grades')).status, 401);
});

test('existing tenant-local and linked-profile indexes enforce real uniqueness', async () => {
  const db = mongoose.connection.db;
  const row = await db.collection('students').findOne({ _id: fixture.fixtureId(1501) });
  await assert.rejects(db.collection('students').insertOne({ ...row, _id: fixture.fixtureId(9903) }), error => error.code === 11000);
  assert.ok((await db.collection('students').indexes()).some(index => index.unique && index.key.userId));
  // Both tenants already contain STU1/REG1: business keys can repeat across tenants.
  assert.equal(await db.collection('students').countDocuments({ studentId: 'STU1' }), 2);
});

async function withOwnedDatabase(action) {
  const database = `echo_class_phase1_${randomBytes(12).toString('hex')}`;
  const env = { ...process.env, TEST_DB_NAME: database, TEST_DB_TOKEN: randomBytes(32).toString('hex'), TEST_MONGODB_URI: target.uri.replace(`/${target.database}`, `/${database}`) };
  const owned = guard.disposableTarget(env);
  const connection = await mongoose.createConnection(owned.uri, { dbName: database, autoIndex: false, autoCreate: false }).asPromise();
  try {
    await guard.claimEmptyDisposableDatabase(connection, owned);
    await action(connection, owned, env);
  } finally {
    try { await guard.dropDisposableDatabase(connection, owned); } finally { await connection.close(); }
  }
}

async function runDemo(env) {
  const child = spawn(process.execPath, ['dist/seed/seed.js'], { env, windowsHide: true, timeout: 60000 });
  let stdout = '', stderr = '';
  child.stdout.on('data', chunk => { stdout += chunk; });
  child.stderr.on('data', chunk => { stderr += chunk; });
  return new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (status, signal) => resolve({ status, signal, stdout, stderr }));
  });
}

test('real owner marker prevents concurrent seed claims, unowned writes and unowned teardown', async () => {
  await withOwnedDatabase(async (connection, owned) => {
    const results = await Promise.allSettled([guard.beginDemoSeed(connection, owned), guard.beginDemoSeed(connection, owned)]);
    assert.equal(results.filter(result => result.status === 'fulfilled' && result.value === true).length, 1);
    assert.equal(results.filter(result => result.status === 'rejected').length, 1);
    const foreign = { ...owned, token: 'f'.repeat(64) };
    await assert.rejects(guard.beginDemoSeed(connection, foreign), /ownership/);
    await assert.rejects(guard.completeDemoSeed(connection, foreign), /ownership/);
    await assert.rejects(guard.dropDisposableDatabase(connection, foreign), /ownership/);
    assert.equal(await connection.db.collection(guard.TEST_MARKER_COLLECTION).countDocuments(), 1);
    await guard.completeDemoSeed(connection, owned);
    assert.equal(await guard.beginDemoSeed(connection, owned), false);
  });
});

test('demo seed refuses non-empty owned data without changing existing documents', { timeout: 90000 }, async () => {
  await withOwnedDatabase(async (connection, owned, env) => {
    await connection.db.collection('unrelated').insertOne({ sentinel: 'keep me' });
    const result = await runDemo(env);
    assert.equal(result.signal, null);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /non-empty disposable database/);
    assert.equal(await connection.db.collection('unrelated').countDocuments({ sentinel: 'keep me' }), 1);
    assert.equal(await connection.db.collection('users').countDocuments(), 0);
    await assert.rejects(guard.beginDemoSeed(connection, owned), /interrupted/);
  });
});

test('completed demo seed rerun keeps edited accounts and unrelated records', { timeout: 180000 }, async () => {
  await withOwnedDatabase(async (connection, owned, env) => {
    const first = await runDemo(env);
    assert.equal(first.signal, null);
    assert.equal(first.status, 0, first.stderr);
    const users = connection.db.collection('users');
    const ids = (await users.find({}).sort({ _id: 1 }).toArray()).map(row => String(row._id));
    assert.equal(ids.length, 24);
    await users.updateOne({ email: 'student001@abcu.edu' }, { $set: { phone: 'retained edit' } });
    await connection.db.collection('unrelated').insertOne({ sentinel: 'keep' });
    const second = await runDemo(env);
    assert.equal(second.signal, null);
    assert.equal(second.status, 0, second.stderr);
    assert.match(second.stdout, /already completed/);
    assert.deepEqual((await users.find({}).sort({ _id: 1 }).toArray()).map(row => String(row._id)), ids);
    assert.equal((await users.findOne({ email: 'student001@abcu.edu' })).phone, 'retained edit');
    assert.equal(await connection.db.collection('unrelated').countDocuments(), 1);
    assert.equal(await guard.beginDemoSeed(connection, owned), false);
  });
});
