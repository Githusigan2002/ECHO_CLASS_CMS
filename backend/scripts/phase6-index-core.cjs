// Additive queue indexes only. No academic BSON or legacy assessment backfill.
const { ObjectId } = require('mongodb');
const { digest } = require('./phase2-deployment-core.cjs');
const KEY = 'phase6-coursework-v1', JOURNAL = '_echo_phase6_deployment';
const indexes = [
  { collection: 'assignmentsubmissions', key: { universityId: 1, assignmentId: 1, status: 1, _id: 1 }, name: 'phase6_assignment_assessment_queue' },
  { collection: 'practicalsubmissions', key: { universityId: 1, practicalExerciseId: 1, status: 1, _id: 1 }, name: 'phase6_practical_assessment_queue' },
];
const normalized = index => { const { v, ns, background, ...rest } = index; return { ...rest, key: Object.entries(rest.key) }; };
async function inspect(db) {
  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map(row => row.name), added = [];
  for (const index of indexes) {
    if (!names.includes(index.collection)) throw new Error('Expected existing submission collection is absent.');
    const current = (await db.collection(index.collection).indexes()).map(normalized), found = current.find(row => row.name === index.name);
    const { collection, ...expected } = index;
    if (found && digest(found) !== digest(normalized(expected))) throw new Error('A Phase 6 index name has a different definition.');
    if (!found) added.push(index.name);
  }
  const receipt = names.includes(JOURNAL) ? await db.collection(JOURNAL).findOne({ _id: KEY }) : null;
  if (receipt?.state === 'applied') {
    if (added.length || !await db.collection('auditevents').findOne({ _id: receipt.auditId, action: 'migration.applied', actorKind: 'migration' })) throw new Error('Phase 6 receipt or indexes are incomplete.');
    return { alreadyApplied: true, addedIndexes: [] };
  }
  if (receipt && receipt.state !== 'rolled_back') throw new Error('Partial Phase 6 deployment requires an explicit pre-use repair.');
  return { alreadyApplied: false, addedIndexes: added };
}
async function apply(db, plan) {
  const current = await inspect(db); if (current.alreadyApplied) return { noOp: true };
  if (digest(plan) !== digest(current)) throw new Error('Phase 6 preflight changed.');
  if (!(await db.listCollections({ name: JOURNAL }).toArray()).length) await db.createCollection(JOURNAL);
  const runId = new ObjectId(), auditId = new ObjectId();
  await db.collection(JOURNAL).updateOne({ _id: KEY }, { $set: { state: 'applying', runId, addedIndexes: plan.addedIndexes, startedAt: new Date() } }, { upsert: true });
  for (const { collection, ...index } of indexes) await db.collection(collection).createIndex(index.key, { name: index.name });
  const session = db.client.startSession();
  try { await session.withTransaction(async () => {
    await db.collection('auditevents').insertOne({ _id: auditId, actorKind: 'migration', actorUserId: null, scope: 'platform', universityId: null, action: 'migration.applied', resourceType: 'migration', resourceId: runId, outcome: 'success', occurredAt: new Date() }, { session });
    const result = await db.collection(JOURNAL).updateOne({ _id: KEY, state: 'applying', runId }, { $set: { state: 'applied', auditId, completedAt: new Date() } }, { session });
    if (result.modifiedCount !== 1) throw new Error('Phase 6 journal changed.');
  }); } finally { await session.endSession(); }
  if (!(await inspect(db)).alreadyApplied) throw new Error('Phase 6 completion verification failed.');
  return { noOp: false, addedIndexes: plan.addedIndexes };
}
async function rollback(db) {
  const receipt = await db.collection(JOURNAL).findOne({ _id: KEY }); if (!receipt || !['applying', 'applied', 'rolled_back'].includes(receipt.state)) throw new Error('A Phase 6 receipt is required.');
  if (receipt.state === 'rolled_back') return { noOp: true };
  for (const name of ['assignmentsubmissions', 'practicalsubmissions', 'grades']) if (await db.collection(name).findOne({ 'assessmentHistory.0': { $exists: true } })) throw new Error('Phase 6 assessments are already in use. Repair forward and retain history.');
  for (const index of indexes.filter(index => receipt.addedIndexes.includes(index.name))) {
    const current = (await db.collection(index.collection).indexes()).find(row => row.name === index.name);
    if (current) { const { collection, ...expected } = index; if (digest(normalized(current)) !== digest(normalized(expected))) throw new Error('Index definition changed; rollback refused.'); await db.collection(index.collection).dropIndex(index.name); }
  }
  const session = db.client.startSession();
  try { await session.withTransaction(async () => {
    await db.collection('auditevents').insertOne({ _id: new ObjectId(), actorKind: 'migration', actorUserId: null, scope: 'platform', universityId: null, action: 'migration.rolled_back', resourceType: 'migration', resourceId: receipt.runId, outcome: 'success', occurredAt: new Date() }, { session });
    await db.collection(JOURNAL).updateOne({ _id: KEY, runId: receipt.runId }, { $set: { state: 'rolled_back', rolledBackAt: new Date() } }, { session });
  }); } finally { await session.endSession(); }
  return { noOp: false };
}
module.exports = { KEY, JOURNAL, indexes, inspect, apply, rollback };
