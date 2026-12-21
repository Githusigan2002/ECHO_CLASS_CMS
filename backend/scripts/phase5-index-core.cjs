const { ObjectId } = require('mongodb');
const { digest } = require('./phase2-deployment-core.cjs');
const KEY = 'phase5-private-files-v1', JOURNAL = '_echo_phase5_deployment';
const indexes = [
  { key: { universityId: 1, ownerUserId: 1, requestKey: 1 }, unique: true, name: 'phase5_upload_request_unique' },
  { key: { state: 1, expiresAt: 1 }, name: 'phase5_orphan_cleanup' },
  { key: { universityId: 1, resource: 1, parentId: 1 }, name: 'phase5_parent_files' },
];
const normalized = index => { const { v, ns, background, ...value } = index; return value; };
async function inspect(db) {
  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map(row => row.name);
  const present = names.includes('privatefiles');
  const current = present ? (await db.collection('privatefiles').indexes()).map(normalized) : [];
  const count = present ? await db.collection('privatefiles').countDocuments() : 0;
  const receipt = names.includes(JOURNAL) ? await db.collection(JOURNAL).findOne({ _id: KEY }) : null;
  for (const index of current.filter(index => index.name !== '_id_')) {
    const expected = indexes.find(expected => expected.name === index.name);
    if (!expected || digest(expected) !== digest(index)) throw new Error('Private file indexes differ from the reviewed contract.');
  }
  const complete = indexes.every(expected => current.some(index => digest(index) === digest(expected)));
  if (receipt?.state === 'applied') {
    if (!complete || !await db.collection('auditevents').findOne({ _id: receipt.auditId, actorKind: 'migration', action: 'migration.applied', resourceType: 'migration' })) throw new Error('Phase 5 completion receipt or indexes are incomplete.');
    return { alreadyApplied: true, present, count, current, addedIndexes: [], createdCollection: false };
  }
  if (receipt && receipt.state !== 'rolled_back') throw new Error('A partial Phase 5 deployment requires explicit inspection or pre-use rollback.');
  if (count) throw new Error('Unreviewed existing private file metadata must be retained and reviewed.');
  return { alreadyApplied: false, present, count, current, addedIndexes: indexes.filter(expected => !current.some(index => index.name === expected.name)).map(index => index.name), createdCollection: !present };
}
async function apply(db, plan) {
  const current = await inspect(db);
  if (current.alreadyApplied) return { noOp: true };
  if (digest(current) !== digest(plan)) throw new Error('Private file preflight changed before apply.');
  const runId = new ObjectId(), auditId = new ObjectId();
  if (!(await db.listCollections({ name: JOURNAL }).toArray()).length) await db.createCollection(JOURNAL);
  await db.collection(JOURNAL).updateOne({ _id: KEY }, { $set: { state: 'applying', runId, startedAt: new Date(), createdCollection: plan.createdCollection, originalIndexes: plan.current, addedIndexes: plan.addedIndexes } }, { upsert: true });
  if (!plan.present) await db.createCollection('privatefiles');
  await db.collection('privatefiles').createIndexes(indexes);
  const session = db.client.startSession();
  try { await session.withTransaction(async () => {
    await db.collection('auditevents').insertOne({ _id: auditId, actorKind: 'migration', actorUserId: null, scope: 'platform', universityId: null, action: 'migration.applied', resourceType: 'migration', resourceId: runId, outcome: 'success', occurredAt: new Date() }, { session });
    const changed = await db.collection(JOURNAL).updateOne({ _id: KEY, state: 'applying', runId }, { $set: { state: 'applied', auditId, completedAt: new Date() } }, { session });
    if (changed.modifiedCount !== 1) throw new Error('Private file deployment journal changed.');
  }); } finally { await session.endSession(); }
  if (!(await inspect(db)).alreadyApplied) throw new Error('Private file deployment verification failed.');
  return { noOp: false, createdCollection: plan.createdCollection, addedIndexes: plan.addedIndexes };
}
async function rollback(db) {
  const receipt = await db.collection(JOURNAL).findOne({ _id: KEY });
  if (!receipt || !['applied', 'applying', 'rolled_back'].includes(receipt.state)) throw new Error('A matching Phase 5 receipt is required for rollback.');
  if (receipt.state === 'rolled_back') return { noOp: true };
  const exists = (await db.listCollections({ name: 'privatefiles' }).toArray()).length > 0;
  if (exists && await db.collection('privatefiles').countDocuments()) throw new Error('Private file metadata is already in use; repair forward without deleting retained files.');
  for (const name of ['assignmentsubmissions', 'practicalsubmissions', 'learningresources', 'harassmentreports']) if (await db.collection(name).findOne({ 'fileIds.0': { $exists: true } })) throw new Error('Parent attachments already exist; metadata rollback is unsafe.');
  if (exists) {
    if (receipt.createdCollection) await db.collection('privatefiles').drop();
    else {
      const currentNames = (await db.collection('privatefiles').indexes()).map(index => index.name);
      for (const name of receipt.addedIndexes) if (currentNames.includes(name)) await db.collection('privatefiles').dropIndex(name);
      if (digest((await db.collection('privatefiles').indexes()).map(normalized)) !== digest(receipt.originalIndexes)) throw new Error('Pre-use rollback did not restore original index metadata.');
    }
  }
  const session = db.client.startSession();
  try { await session.withTransaction(async () => {
    await db.collection('auditevents').insertOne({ _id: new ObjectId(), actorKind: 'migration', actorUserId: null, scope: 'platform', universityId: null, action: 'migration.rolled_back', resourceType: 'migration', resourceId: receipt.runId, outcome: 'success', occurredAt: new Date() }, { session });
    await db.collection(JOURNAL).updateOne({ _id: KEY, runId: receipt.runId }, { $set: { state: 'rolled_back', rolledBackAt: new Date() } }, { session });
  }); } finally { await session.endSession(); }
  return { noOp: false };
}
module.exports = { KEY, JOURNAL, indexes, inspect, apply, rollback };
