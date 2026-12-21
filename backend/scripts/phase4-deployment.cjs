// Existing-data deployment is a separate operator action. Ordinary startup and
// tenant setup never drop an old index. No Phase 2 apply/cutoff helper is invoked.
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createHash, randomBytes } = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { MongoClient, BSON, ObjectId } = require('mongodb');
const core = require('./phase4-index-core.cjs');
// These two exports only read raw BSON/options/indexes; they do not migrate data.
const { snapshot, digest } = require('./phase2-deployment-core.cjs');
const { createProtectedDirectory } = require('./private-directory.cjs');
const root = path.resolve(__dirname, '../..');
// Optional process-local resolver; never changes Windows/network settings.
const resolver = process.argv.find(value => value.startsWith('--dns-server='))?.split('=')[1];
if (resolver) require('node:dns').setServers([resolver]);
async function tool(directory, name, args) {
  const executable = path.join(root, 'backend/node_modules/.cache/database-tools-100.20.0/mongodb-database-tools-windows-x86_64-100.20.0/bin', `${name}.exe`);
  const log = fs.openSync(path.join(directory, `${name}-${Date.now()}.private.log`), 'wx', 0o600);
  const runtime = path.join(directory, 'runtime'); fs.mkdirSync(runtime, { recursive: true });
  try {
    const child = spawn(executable, args, { env: { ...process.env, TEMP: runtime, TMP: runtime }, windowsHide: true, stdio: ['ignore', log, log], timeout: 180000 });
    const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('close', (status, signal) => resolve(signal ? -1 : status)); });
    if (code !== 0) throw new Error('Protected backup/restore tool failed. Inspect its private log.');
  } finally { fs.closeSync(log); }
}
async function backup(directory, uri, sourceName, excludeCollection) {
  const config = path.join(directory, `connection-${randomBytes(6).toString('hex')}.private.yml`);
  const archive = path.join(directory, 'before-phase4.archive.gz');
  try {
    const toolUri = await require('./phase4-connection.cjs').databaseToolsUri(uri);
    fs.writeFileSync(config, `uri: ${JSON.stringify(toolUri)}\n`, { flag: 'wx', mode: 0o600 });
    await tool(directory, 'mongodump', [`--config=${config}`, `--db=${sourceName}`, `--archive=${archive}`, '--gzip', ...(excludeCollection ? [`--excludeCollection=${excludeCollection}`] : [])]);
  } finally { if (fs.existsSync(config)) fs.unlinkSync(config); }
  const sha256 = createHash('sha256').update(fs.readFileSync(archive)).digest('hex');
  fs.writeFileSync(archive + '.sha256', sha256 + '\n', { flag: 'wx', mode: 0o600 });
  return { archive, sha256, bytes: fs.statSync(archive).size };
}
async function rehearse(directory, archive, sourceName, sourceSnapshot, activationReview) {
  const runtime = path.join(root, 'backend/node_modules/.cache/phase1-runtime'); fs.mkdirSync(runtime, { recursive: true });
  const previous = { TEMP: process.env.TEMP, TMP: process.env.TMP, TMPDIR: process.env.TMPDIR };
  Object.assign(process.env, { TEMP: runtime, TMP: runtime, TMPDIR: runtime });
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  const mongoose = (await import('mongoose')).default;
  const guard = await import(pathToFileURL(path.join(root, 'backend/dist/testing/disposableDatabase.js')));
  const repl = await MongoMemoryReplSet.create({ binary: { downloadDir: path.join(root, 'backend/node_modules/.cache/mongodb-binaries') }, replSet: { count: 1, storageEngine: 'wiredTiger' } });
  const database = `echo_class_phase1_${randomBytes(12).toString('hex')}`;
  const target = guard.disposableTarget({ NODE_ENV: 'test', MONGODB_URI: '', TEST_MONGODB_URI: repl.getUri(database), TEST_DB_NAME: database, TEST_DB_TOKEN: randomBytes(32).toString('hex') });
  let client;
  const connection = mongoose.createConnection();
  try {
    await connection.openUri(target.uri, { dbName: database, autoCreate: false, autoIndex: false });
    await guard.claimEmptyDisposableDatabase(connection, target);
    await tool(directory, 'mongorestore', [`--uri=${target.uri}`, `--archive=${archive}`, '--gzip', `--nsInclude=${sourceName}.*`, `--nsFrom=${sourceName}.*`, `--nsTo=${database}.*`, '--stopOnError', '--maintainInsertionOrder', '--numParallelCollections=1']);
    await guard.requireDisposableMarker(connection, target);
    client = new MongoClient(target.uri); await client.connect(); const db = client.db(database);
    const restored = await snapshot(db, [guard.TEST_MARKER_COLLECTION]);
    if (digest(restored) !== digest(sourceSnapshot)) throw new Error('Restored raw BSON/options/indexes do not match the backup source.');
    const plan = await core.inspect(db);
    if (!plan.alreadyApplied) {
      await core.apply(db, plan);
      const applied = await snapshot(db, [guard.TEST_MARKER_COLLECTION]);
      if (!(await core.apply(db, plan)).noOp || digest(await snapshot(db, [guard.TEST_MARKER_COLLECTION])) !== digest(applied)) throw new Error('Rehearsal rerun changed data or indexes.');
      await core.rollback(db, plan);
      if (digest(await snapshot(db, [guard.TEST_MARKER_COLLECTION])) !== digest(sourceSnapshot)) throw new Error('Rehearsed rollback did not restore exact metadata and BSON.');
    }
    const result = { restoredBsonOptionsIndexesMatch: true, indexApplyAndNoOpVerified: true, preActivationRollbackVerified: !plan.alreadyApplied };
    if (activationReview) {
      // Default application models connect only to this guarded restored copy.
      if (mongoose.connection.readyState) throw new Error('Activation rehearsal requires an unused default connection.');
      await mongoose.connect(target.uri, { dbName: database, autoCreate: false, autoIndex: false });
      await guard.requireDisposableMarker(mongoose.connection, target);
      await import(pathToFileURL(path.join(root, 'backend/dist/app.js')));
      const setup = await import(pathToFileURL(path.join(root, 'backend/dist/services/teachingSetup.js')));
      await core.apply(db, await core.inspect(db));
      await setup.provisionTeachingStorage();
      const AuditEvent = (await import(pathToFileURL(path.join(root, 'backend/dist/models/AuditEvent.js')))).default;
      const first = activationReview.universities.find(row => !row.alreadyEnabled);
      if (first) {
        const beforeFault = await snapshot(db, [guard.TEST_MARKER_COLLECTION]);
        const saved = AuditEvent.prototype.save;
        AuditEvent.prototype.save = function () { throw new Error('Rehearsed activation audit failure'); };
        let rejected = false;
        try { await setup.activateReviewedTeaching(first.universityId, first, { kind: 'migration' }); }
        catch { rejected = true; }
        finally { AuditEvent.prototype.save = saved; }
        if (!rejected || digest(await snapshot(db, [guard.TEST_MARKER_COLLECTION])) !== digest(beforeFault)) throw new Error('Restored activation fault did not roll back atomically.');
      }
      let allocations = 0;
      for (const row of activationReview.universities) {
        const applied = await setup.activateReviewedTeaching(row.universityId, row, { kind: 'migration' });
        allocations += applied.allocations || 0;
      }
      const activated = await snapshot(db, [guard.TEST_MARKER_COLLECTION]);
      for (const row of activationReview.universities) if (!(await setup.activateReviewedTeaching(row.universityId, row, { kind: 'migration' })).noOp) throw new Error('Restored activation rerun was not a no-op.');
      if (digest(await snapshot(db, [guard.TEST_MARKER_COLLECTION])) !== digest(activated)) throw new Error('Restored activation rerun changed data.');
      const changed = new Set(['universities', 'auditevents', 'timetables', 'teachingallocations', 'teachingsessions', 'sessionattendances', 'attendancerevisions']);
      if (!sourceSnapshot.filter(row => !changed.has(row.name)).every(row => digest(row) === digest(activated.find(current => current.name === row.name)))) throw new Error('Activation rehearsal changed unrelated restored records.');
      result.activation = { universities: activationReview.universities.length, allocations, auditFailureAtomic: true, rerunNoOp: true, unrelatedCollectionsUnchanged: true, migrationActor: true };
    }
    return result;
  } finally {
    if (client) await client.close();
    if (activationReview && mongoose.connection.readyState) await mongoose.disconnect();
    try { if (connection.readyState) await guard.dropDisposableDatabase(connection, target); }
    finally {
      await connection.close(); await repl.stop();
      for (const key of Object.keys(previous)) if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key];
    }
  }
}
async function main() {
  const execute = process.argv.includes('--execute-authorized-phase4'), inspect = process.argv.includes('--inspect');
  if (execute === inspect) throw new Error('Choose --inspect or the separately authorized --execute-authorized-phase4 action.');
  const config = require('dotenv').parse(fs.readFileSync(path.join(root, 'backend/.env')));
  const client = new MongoClient(config.MONGODB_URI, { serverSelectionTimeoutMS: 10000, connectTimeoutMS: 5000, maxPoolSize: 3 });
  const report = { startedAt: new Date().toISOString(), database: 'EchoClassDB', configuredDatabase: client.options.dbName, mode: execute ? 'apply' : 'read-only', status: 'IN_PROGRESS', stage: 'connect', applicationWrites: false };
  let directory;
  const output = path.join(root, `docs/phase4/${execute ? 'deployment-result' : 'deployment-inspection'}.json`);
  const save = () => fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
  try {
    await client.connect();
    report.stage = 'target-validation';
    if (client.options.dbName !== 'EchoClassDB') throw new Error('Only explicitly configured EchoClassDB is supported; no default target is selected.');
    report.stage = 'index-preflight';
    const db = client.db('EchoClassDB'), plan = await core.inspect(db);
    Object.assign(report, { legacyTimetables: plan.before.documents, timetableDigest: plan.before.digest, oldIndexName: plan.oldIndexName, alreadyApplied: plan.alreadyApplied });
    if (!execute) { report.status = 'PASS'; save(); return; }
    if (plan.alreadyApplied) {
      const journal = await db.collection('_echo_phase4_deployment').findOne({ _id: 'phase4-scheduling-v1' });
      if (!journal || !(await db.collection('auditevents').findOne({ _id: journal.auditId, actorKind: 'migration', action: 'migration.applied' }))) throw new Error('Indexes are already changed without a completed deployment receipt. Review the protected manifest and repair forward; do not claim success.');
      report.noOp = true; report.status = 'PASS'; save(); return;
    }
    if (!(await db.collection('systemconfigs').findOne({ key: 'global' }))?.isMaintenanceMode) throw new Error('Put the application in maintenance and stop academic writers before deployment.');
    if (await db.collection('universities').countDocuments({ teachingPolicyVersion: 4 })) throw new Error('Unexpected activated universities under the old global index. Repair forward after review.');
    directory = path.join(root, 'backend/.private/phase4-deployment', new Date().toISOString().replace(/[:.]/g, '-')); createProtectedDirectory(directory);
    report.privateBackupDirectory = path.relative(root, directory);
    const before = await snapshot(db), sourceTest = await snapshot(client.db('test'));
    fs.writeFileSync(path.join(directory, 'manifest.private.ejson'), BSON.EJSON.stringify({ ...plan, auditId: new ObjectId() }, { relaxed: false }), { flag: 'wx', mode: 0o600 });
    fs.writeFileSync(path.join(directory, 'before.private.ejson'), BSON.EJSON.stringify(before, { relaxed: false }), { flag: 'wx', mode: 0o600 });
    const copied = await backup(directory, config.MONGODB_URI, 'EchoClassDB');
    Object.assign(report, { archiveSha256: copied.sha256, archiveBytes: copied.bytes });
    if (digest(await snapshot(db)) !== digest(before)) throw new Error('Source changed while backing up. No index was removed.');
    const activationReview = process.argv.includes('--rehearse-activation') ? JSON.parse(fs.readFileSync(path.join(root, 'docs/phase4/rollout-preview.json'))) : null;
    if (activationReview && (activationReview.status !== 'PASS' || activationReview.database !== 'EchoClassDB')) throw new Error('Reviewed activation plan is required.');
    report.rehearsal = await rehearse(directory, copied.archive, 'EchoClassDB', before, activationReview);
    if (digest(await snapshot(db)) !== digest(before)) throw new Error('Source changed during rehearsal. No index was removed.');
    report.applicationWrites = true;
    if (!(await db.listCollections({ name: '_echo_phase4_deployment' }).toArray()).length) await db.createCollection('_echo_phase4_deployment');
    report.apply = await core.apply(db, plan);
    const auditId = BSON.EJSON.parse(fs.readFileSync(path.join(directory, 'manifest.private.ejson'), 'utf8')).auditId;
    const session = client.startSession();
    try { await session.withTransaction(async () => {
      await db.collection('auditevents').insertOne({ _id: auditId, actorKind: 'migration', actorUserId: null, scope: 'platform', universityId: null, action: 'migration.applied', resourceType: 'migration', resourceId: auditId, outcome: 'success', occurredAt: new Date() }, { session });
      await db.collection('_echo_phase4_deployment').insertOne({ _id: 'phase4-scheduling-v1', auditId, archiveSha256: copied.sha256, completedAt: new Date() }, { session });
    }); } finally { await session.endSession(); }
    const after = await snapshot(db);
    report.unrelatedCollectionsUnchanged = before.filter(row => !['timetables', 'auditevents', '_echo_phase4_deployment'].includes(row.name)).every(row => digest(row) === digest(after.find(current => current.name === row.name)));
    report.originalBsonPreserved = before.filter(row => !['auditevents', '_echo_phase4_deployment'].includes(row.name)).every(row => row.bsonSha256 === after.find(current => current.name === row.name)?.bsonSha256 && row.count === after.find(current => current.name === row.name)?.count);
    report.sourceTestUnchanged = digest(sourceTest) === digest(await snapshot(client.db('test')));
    report.actualRerunNoOp = (await core.apply(db, plan)).noOp;
    if (!report.unrelatedCollectionsUnchanged || !report.originalBsonPreserved || !report.sourceTestUnchanged || !report.actualRerunNoOp) throw new Error('Postflight mismatch. Keep maintenance enabled and repair forward.');
    report.status = 'PASS'; report.completedAt = new Date().toISOString(); save();
  } catch (error) {
    report.status = 'FAIL'; report.errorType = error.name;
    // Publish only our fixed prerequisite messages, never driver/URI errors.
    const safeReasons = [
      'Only explicitly configured EchoClassDB is supported; no default target is selected.',
      'Legacy timetable collisions require explicit repair before migration.',
      'Unexpected legacy partial-index definition; aborting.',
      'Unexpected duplicate old timetable indexes; aborting.',
      'Put the application in maintenance and stop academic writers before deployment.',
      'Unexpected activated universities under the old global index. Repair forward after review.',
    ];
    report.reason = safeReasons.includes(error.message) ? error.message : 'Stopped at deployment checks. Keep maintenance enabled after any partial index change; inspect the private log and repair forward.'; save();
    if (directory) fs.writeFileSync(path.join(directory, 'failure.private.log'), String(error.stack || error), { flag: 'wx', mode: 0o600 });
    throw new Error('Phase 4 deployment did not complete; credentials are omitted from public logs.');
  } finally { await client.close(); }
}
module.exports = { backup, rehearse, tool };
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
