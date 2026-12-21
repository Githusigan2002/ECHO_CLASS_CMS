// M10: additive collections/indexes only; no author backfill, grants or legacy BSON edits.
const { ObjectId } = require('mongodb');
const { digest } = require('./phase2-deployment-core.cjs');
const KEY = 'phase7-sensitive-communications-v1', JOURNAL = '_echo_phase7_deployment';
const collections = ['communicationevents', 'feedbackperiods', 'anonymousfeedbackresponses', 'feedbackeligibilities'];
const indexes = [
  { collection: 'communicationevents', key: { state: 1, retryAt: 1, availableAt: 1 }, name: 'phase7_delivery_queue' },
  { collection: 'feedbackperiods', key: { universityId: 1, lecturerId: 1, subjectId: 1, opensAt: 1 }, name: 'phase7_feedback_periods' },
  { collection: 'feedbackperiods', key: { universityId: 1, lecturerId: 1, subjectId: 1, academicYear: 1, semester: 1 }, name: 'phase7_feedback_term', unique: true },
  { collection: 'anonymousfeedbackresponses', key: { universityId: 1, periodId: 1, moderation: 1, _id: 1 }, name: 'phase7_feedback_moderation' },
  { collection: 'feedbackeligibilities', key: { universityId: 1, periodId: 1, userId: 1 }, name: 'phase7_feedback_participation', unique: true },
];
const normalized = index => { const { v, ns, background, buildUUID, ...rest } = index; return { ...rest, key: Object.entries(rest.key) }; };
async function inspect(db) {
  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map(row => row.name);
  if (!['auditevents', 'notifications', 'harassmentreports'].every(name => names.includes(name))) throw new Error('Existing audit, notification and case collections are required.');
  const createdCollections = collections.filter(name => !names.includes(name)), addedIndexes = [];
  for (const { collection, ...expected } of indexes) {
    const found = names.includes(collection) ? (await db.collection(collection).indexes()).find(index => index.name === expected.name) : null;
    if (found && digest(normalized(found)) !== digest(normalized(expected))) throw new Error('A Phase 7 index name has a different definition.');
    if (!found) addedIndexes.push(expected.name);
  }
  const receipt = names.includes(JOURNAL) ? await db.collection(JOURNAL).findOne({ _id: KEY }) : null;
  if (receipt?.state === 'applied') {
    if (createdCollections.length || addedIndexes.length || !await db.collection('auditevents').findOne({ _id: receipt.auditId, actorKind: 'migration', action: 'migration.applied' })) throw new Error('The Phase 7 receipt, audit or indexes are incomplete.');
    return { alreadyApplied: true, createdCollections: [], addedIndexes: [] };
  }
  if (receipt && receipt.state !== 'rolled_back') throw new Error('Partial Phase 7 deployment requires an explicit pre-use repair.');
  return { alreadyApplied: false, createdCollections, addedIndexes };
}
async function apply(db, plan) {
  const current = await inspect(db); if (current.alreadyApplied) return { noOp: true };
  if (digest(plan) !== digest(current)) throw new Error('Phase 7 preflight changed.');
  if (!(await db.listCollections({ name: JOURNAL }).toArray()).length) await db.createCollection(JOURNAL);
  const runId = new ObjectId(), auditId = new ObjectId();
  await db.collection(JOURNAL).updateOne({ _id: KEY, $or: [{ state: 'rolled_back' }, { state: { $exists: false } }] }, { $set: { state: 'applying', runId, createdCollections: plan.createdCollections, addedIndexes: plan.addedIndexes, startedAt: new Date() } }, { upsert: true });
  for (const name of plan.createdCollections) await db.createCollection(name);
  for (const { collection, key, name, unique } of indexes) await db.collection(collection).createIndex(key, { name, ...(unique ? { unique: true } : {}) });
  const session = db.client.startSession();
  try { await session.withTransaction(async () => {
    await db.collection('auditevents').insertOne({ _id: auditId, actorKind: 'migration', actorUserId: null, scope: 'platform', universityId: null, action: 'migration.applied', resourceType: 'migration', resourceId: runId, outcome: 'success', occurredAt: new Date() }, { session });
    const result = await db.collection(JOURNAL).updateOne({ _id: KEY, state: 'applying', runId }, { $set: { state: 'applied', auditId, completedAt: new Date() } }, { session });
    if (result.modifiedCount !== 1) throw new Error('Phase 7 deployment journal changed.');
  }); } finally { await session.endSession(); }
  if (!(await inspect(db)).alreadyApplied) throw new Error('Phase 7 completion verification failed.');
  return { noOp: false, createdCollections: plan.createdCollections, addedIndexes: plan.addedIndexes };
}
async function rollback(db) {
  const receipt = await db.collection(JOURNAL).findOne({ _id: KEY });
  if (!receipt || !['applying', 'applied', 'rolled_back'].includes(receipt.state)) throw new Error('A Phase 7 deployment receipt is required.');
  if (receipt.state === 'rolled_back') return { noOp: true };
  for (const name of collections) if (await db.collection(name).findOne({})) throw new Error('Phase 7 data is in use. Preserve participation, anonymous responses and pending delivery; repair forward.');
  if (await db.collection('harassmentreports').findOne({ $or: [{ 'caseHistory.0': { $exists: true } }, { 'internalNotes.0': { $exists: true } }, { 'studentUpdates.0': { $exists: true } }, { version: { $gt: 0 } }] })) throw new Error('Phase 7 cases are in use. Preserve retained case history and repair forward.');
  for (const { collection, ...expected } of indexes.filter(index => receipt.addedIndexes.includes(index.name))) {
    const exists = (await db.listCollections({ name: collection }).toArray()).length;
    const found = exists && (await db.collection(collection).indexes()).find(index => index.name === expected.name);
    if (found) { if (digest(normalized(found)) !== digest(normalized(expected))) throw new Error('An index definition changed; rollback refused.'); await db.collection(collection).dropIndex(expected.name); }
  }
  for (const name of receipt.createdCollections) if ((await db.listCollections({ name }).toArray()).length) await db.collection(name).drop();
  const session = db.client.startSession();
  try { await session.withTransaction(async () => {
    await db.collection('auditevents').insertOne({ _id: new ObjectId(), actorKind: 'migration', actorUserId: null, scope: 'platform', universityId: null, action: 'migration.rolled_back', resourceType: 'migration', resourceId: receipt.runId, outcome: 'success', occurredAt: new Date() }, { session });
    await db.collection(JOURNAL).updateOne({ _id: KEY, runId: receipt.runId }, { $set: { state: 'rolled_back', rolledBackAt: new Date() } }, { session });
  }); } finally { await session.endSession(); }
  return { noOp: false };
}
module.exports = { KEY, JOURNAL, collections, indexes, normalized, inspect, apply, rollback };
