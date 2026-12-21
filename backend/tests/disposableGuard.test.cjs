const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
let guard;
const database = 'echo_class_phase1_0123456789abcdef01234567';
const valid = () => ({ NODE_ENV: 'test', TEST_MONGODB_URI: `mongodb://127.0.0.1:27019/${database}?replicaSet=testset`, TEST_DB_NAME: database, TEST_DB_TOKEN: 'a'.repeat(64) });

test('guard rejects missing, ordinary, remote, ambiguous and unowned targets before I/O', async () => {
  guard = await import('../dist/testing/disposableDatabase.js');
  for (const env of [{}, { MONGODB_URI: 'mongodb://localhost/echoclass' }, { ...valid(), NODE_ENV: 'development' }, { ...valid(), TEST_DB_NAME: 'echoclass' }, { ...valid(), TEST_DB_TOKEN: '' }, { ...valid(), TEST_MONGODB_URI: `mongodb+srv://remote.example/${database}` }, { ...valid(), TEST_MONGODB_URI: `mongodb://remote.example:27017/${database}` }, { ...valid(), TEST_MONGODB_URI: `mongodb://127.0.0.1:27019/other` }, { ...valid(), TEST_MONGODB_URI: `mongodb://127.0.0.1:27019/${database}?dbName=echoclass` }, { ...valid(), MONGODB_URI: valid().TEST_MONGODB_URI }]) assert.throws(() => guard.disposableTarget(env));
  assert.equal(guard.disposableTarget(valid()).database, database);
});

test('cleanup never calls dropDatabase without matching marker and connected database', async () => {
  guard ||= await import('../dist/testing/disposableDatabase.js');
  const target = guard.disposableTarget(valid()); let drops = 0;
  const fake = marker => ({ name: database, db: { collection: () => ({ findOne: async () => marker }) }, dropDatabase: async () => { drops++; } });
  for (const marker of [null, { token: 'foreign' }, { token: target.token, database: 'other', purpose: guard.TEST_MARKER_ID }]) await assert.rejects(guard.dropDisposableDatabase(fake(marker), target));
  await assert.rejects(guard.dropDisposableDatabase({ ...fake(null), name: 'echoclass' }, target));
  assert.equal(drops, 0);
  await guard.dropDisposableDatabase(fake({ token: target.token, database, purpose: guard.TEST_MARKER_ID }), target);
  assert.equal(drops, 1);
});

test('fixture owner cannot adopt an existing unmarked database', async () => {
  guard ||= await import('../dist/testing/disposableDatabase.js');
  let inserts = 0;
  const connection = { name: database, db: { listCollections: () => ({ toArray: async () => [{ name: 'users' }] }), collection: () => ({ findOne: async () => null, insertOne: async () => { inserts++; } }) } };
  await assert.rejects(guard.claimEmptyDisposableDatabase(connection, guard.disposableTarget(valid())));
  assert.equal(inserts, 0);
});

test('demo seed refuses an ordinary application URI before attempting a connection', { timeout: 65000 }, async () => {
  const child = spawn(process.execPath, ['dist/seed/seed.js'], { env: { ...process.env, NODE_ENV: 'development', MONGODB_URI: 'mongodb://127.0.0.1:1/echoclass', TEST_MONGODB_URI: '', TEST_DB_NAME: '', TEST_DB_TOKEN: '' }, windowsHide: true, timeout: 60000 });
  let stdout = '', stderr = '';
  child.stdout.on('data', chunk => { stdout += chunk; });
  child.stderr.on('data', chunk => { stderr += chunk; });
  const { status, signal } = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (status, signal) => resolve({ status, signal }));
  });
  assert.equal(signal, null, 'seed must exit by refusal, not by timeout/termination');
  assert.notEqual(status, 0); assert.match(stderr, /require NODE_ENV=test/); assert.doesNotMatch(stdout, /MongoDB connected/);
});
