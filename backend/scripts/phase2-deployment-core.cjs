// Native-client deployment engine. No application .env imports or target defaults.
// Caller must verify a protected manifest, backup/rehearsal and exact target.
const { BSON, ObjectId } = require('mongodb');
const { createHash } = require('node:crypto');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const KEY = 'phase2-security-v1';
const canonical = value => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;
const digest = value => createHash('sha256').update(JSON.stringify(canonical(BSON.EJSON.serialize(value, { relaxed: false })))).digest('hex');
const eligible = row => ['super_admin', 'university_admin', 'student', 'lecturer'].includes(row.role) && (row.role === 'super_admin' ? row.universityId == null : Boolean(row.universityId));
const revoked = ['resetOtp', 'resetOtpExpires', 'resetToken', 'resetTokenExpires', 'twoFactorChallengeHash', 'twoFactorTempSecret', 'twoFactorTempSecretExpires'];
async function preflight(db) { return (await import(pathToFileURL(path.resolve(__dirname, '../dist/migrations/identityPreflight.js')))).identityPreflight(db); }
async function snapshot(db, omit = []) {
  const result = [];
  for (const info of (await db.listCollections({}, { nameOnly: false }).toArray()).sort((a, b) => a.name.localeCompare(b.name))) {
    if (omit.includes(info.name)) continue;
    if (info.type !== 'collection' || info.name.startsWith('system.') || info.options?.timeseries) throw new Error('Unsupported collection.');
    const hash = createHash('sha256'); let count = 0;
    for await (const raw of db.collection(info.name).find({}, { raw: true, sort: { _id: 1 } })) { hash.update(raw); count++; }
    const indexes = (await db.collection(info.name).indexes()).map(({ v, ns, background, buildUUID, ...rest }) => rest).sort((a, b) => a.name.localeCompare(b.name));
    result.push({ name: info.name, count, bsonSha256: hash.digest('hex'), options: digest(info.options || {}), indexes: digest(indexes) });
  }
  return result;
}
async function plan(db) {
  const inspection = await preflight(db);
  const users = await db.collection('users').find({}).sort({ _id: 1 }).toArray();
  const unresolved = users.filter(row => !eligible(row));
  const unresolvedIds = new Set(unresolved.map(row => String(row._id)));
  // Only the already-reviewed structural legacy exceptions may remain. Every
  // collision/placement/role mismatch fails before ANY data or index mutation.
  const allowed = new Set(['unrecognized-role', 'missing-explicit-name', 'invalid-university-link', 'missing-compatible-academic-profile']);
  for (const issue of inspection.exceptions) {
    if (issue.reason === 'invalid-profile-status') continue;
    if (issue.collection !== 'users' || !unresolvedIds.has(issue.id) || !allowed.has(issue.reason)) throw new Error('Unreviewed preflight exception.');
  }
  const now = new Date(), runId = new ObjectId(), changes = [];
  for (const collection of ['students', 'lecturers']) for (const before of await db.collection(collection).find({}).sort({ _id: 1 }).toArray()) {
    if (before.status !== undefined) {
      const valid = collection === 'students' ? ['active', 'inactive', 'graduated'] : ['active', 'inactive', 'on_leave', 'retired'];
      if (!valid.includes(before.status)) throw new Error('Unknown explicit profile status needs individual review.');
      continue;
    }
    const user = users.find(row => String(row._id) === String(before.userId));
    if (!user || !eligible(user) || !['active', 'inactive'].includes(user.status)) throw new Error('Missing status has no compatible central account.');
    // Existing schema defaults missing profiles to active. Respect explicit
    // inactive central accounts; never infer graduation, leave or retirement.
    changes.push({ collection, before, after: { ...before, status: user.status, updatedAt: now } });
  }
  for (const before of users.filter(eligible)) {
    if (before.sessionVersion !== undefined && (!Number.isSafeInteger(before.sessionVersion) || before.sessionVersion < 0)) throw new Error('Invalid session version.');
    const after = { ...before, sessionVersion: (before.sessionVersion ?? 0) + 1, updatedAt: now };
    for (const field of revoked) delete after[field];
    changes.push({ collection: 'users', before, after });
  }
  const manifest = { key: KEY, runId, createdAt: now, database: db.databaseName, changes, unresolved: unresolved.map(row => ({ id: row._id, digest: digest(row) })), inspection };
  manifest.planDigest = digest({ key: manifest.key, runId, changes, unresolved: manifest.unresolved });
  return manifest;
}
async function ensureFoundation(db) {
  const names = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map(row => row.name));
  for (const name of ['auditevents', 'casehandlergrants', '_echo_phase2_deployment']) if (!names.has(name)) await db.createCollection(name);
  await db.collection('auditevents').createIndex({ scope: 1, universityId: 1, occurredAt: -1 });
  await db.collection('casehandlergrants').createIndex({ universityId: 1, userId: 1 }, { unique: true });
  await db.collection('students').createIndex({ universityId: 1, registrationNo: 1 }, { name: 'student_registration_populated_unique', unique: true, partialFilterExpression: { registrationNo: { $type: 'string', $gt: '' } } });
  const username = (await db.collection('users').indexes()).find(row => row.name === 'username_1');
  if (!username || !username.sparse || digest(username.key) !== digest({ username: 1 })) throw new Error('Username index differs from the reviewed deployment.');
  if (!username.unique) {
    // Convert in place; retain sparse semantics and never drop the index.
    await db.command({ collMod: 'users', index: { name: 'username_1', prepareUnique: true } });
    await db.command({ collMod: 'users', index: { name: 'username_1', unique: true }, dryRun: true });
    await db.command({ collMod: 'users', index: { name: 'username_1', unique: true } });
  }
}
function event(manifest, action, collection, row) {
  return { _id: new ObjectId(), actorKind: 'migration', actorUserId: null, scope: collection === 'migration' || row.role === 'super_admin' ? 'platform' : 'tenant', universityId: row.universityId ?? null, action, resourceType: { users: 'user', students: 'student', lecturers: 'lecturer', migration: 'migration' }[collection], resourceId: row._id, outcome: 'success', occurredAt: new Date() };
}
async function checkManifest(db, manifest) {
  if (manifest.key !== KEY || manifest.planDigest !== digest({ key: manifest.key, runId: manifest.runId, changes: manifest.changes, unresolved: manifest.unresolved })) throw new Error('Manifest digest mismatch.');
  const inspection = await preflight(db);
  if (digest(inspection.exceptions) !== digest(manifest.inspection.exceptions)) throw new Error('Preflight exceptions changed after review.');
  for (const row of manifest.unresolved) if (digest(await db.collection('users').findOne({ _id: row.id })) !== row.digest) throw new Error('Unresolved account changed.');
  for (const change of manifest.changes) if (digest(await db.collection(change.collection).findOne({ _id: change.before._id })) !== digest(change.before)) throw new Error('Record changed after backup/review.');
}
async function apply(client, db, manifest) {
  const previous = await db.collection('_echo_phase2_deployment').findOne({ _id: KEY });
  if (previous) {
    if (previous.state !== 'applied' || previous.planDigest !== manifest.planDigest) throw new Error('Deployment journal does not permit this apply.');
    await verify(db, manifest); return { noOp: true, changed: 0 };
  }
  await checkManifest(db, manifest);
  await ensureFoundation(db);
  const session = client.startSession();
  try { await session.withTransaction(async () => {
    for (const change of manifest.changes) {
      const current = await db.collection(change.collection).findOne({ _id: change.before._id }, { session });
      if (digest(current) !== digest(change.before)) throw new Error('Concurrent write; abort migration.');
      const result = await db.collection(change.collection).replaceOne({ _id: change.before._id }, change.after, { session });
      if (result.matchedCount !== 1) throw new Error('Migration lost target.');
      await db.collection('auditevents').insertOne(event(manifest, 'migration.applied', change.collection, change.after), { session });
    }
    await db.collection('_echo_phase2_deployment').insertOne({ _id: KEY, runId: manifest.runId, planDigest: manifest.planDigest, state: 'applied', appliedAt: new Date(), changed: manifest.changes.length, unresolved: manifest.unresolved.length }, { session });
    await db.collection('auditevents').insertOne(event(manifest, 'migration.applied', 'migration', { _id: manifest.runId }), { session });
  }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } }); } finally { await session.endSession(); }
  await verify(db, manifest); return { noOp: false, changed: manifest.changes.length };
}
async function verify(db, manifest) {
  for (const change of manifest.changes) if (digest(await db.collection(change.collection).findOne({ _id: change.after._id })) !== digest(change.after)) throw new Error('Post-migration record differs.');
  for (const row of manifest.unresolved) if (digest(await db.collection('users').findOne({ _id: row.id })) !== row.digest) throw new Error('Unresolved identity was modified.');
  const inspection = await preflight(db);
  if (inspection.exceptions.some(row => row.collection !== 'users' || !manifest.unresolved.some(user => String(user.id) === row.id))) throw new Error('Uncontained post-migration exception.');
  const userIndexes = await db.collection('users').indexes();
  if (!userIndexes.some(row => row.name === 'username_1' && row.unique && row.sparse)) throw new Error('Username uniqueness not deployed.');
  if (!(await db.collection('students').indexes()).some(row => row.name === 'student_registration_populated_unique' && row.unique && row.partialFilterExpression)) throw new Error('Registration index not deployed.');
  return { exceptionCounts: inspection.exceptionCounts, unresolvedAccounts: manifest.unresolved.length, unresolvedIdentitiesUnchanged: true };
}
async function rollbackProfiles(client, db, manifest) {
  // Security revocation, audit and indexes are forward-only. Never restore
  // old tokens, pending challenges or a weaker uniqueness/privacy policy.
  const session = client.startSession();
  try { await session.withTransaction(async () => {
    const journal = await db.collection('_echo_phase2_deployment').findOne({ _id: KEY, state: 'applied', planDigest: manifest.planDigest }, { session });
    if (!journal) throw new Error('No matching applied migration.');
    for (const change of manifest.changes.filter(row => row.collection !== 'users')) {
      if (digest(await db.collection(change.collection).findOne({ _id: change.after._id }, { session })) !== digest(change.after)) throw new Error('Later edit prevents rollback.');
      await db.collection(change.collection).replaceOne({ _id: change.before._id }, change.before, { session });
      await db.collection('auditevents').insertOne(event(manifest, 'migration.rolled_back', change.collection, change.before), { session });
    }
    await db.collection('_echo_phase2_deployment').updateOne({ _id: KEY, state: 'applied' }, { $set: { state: 'profiles_rolled_back', rolledBackAt: new Date() } }, { session });
    await db.collection('auditevents').insertOne(event(manifest, 'migration.rolled_back', 'migration', { _id: manifest.runId }), { session });
  }); } finally { await session.endSession(); }
}
module.exports = { KEY, digest, plan, snapshot, apply, verify, rollbackProfiles, checkManifest };
