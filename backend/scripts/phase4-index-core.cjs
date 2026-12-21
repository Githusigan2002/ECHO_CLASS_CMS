const { createHash } = require('node:crypto');
const key = { universityId: 1, classId: 1, day: 1, startTime: 1 };
const partialName = 'legacy_timetable_slot_unique';
const rangeName = 'phase4_timetable_active_range';
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const oldUnique = index => index.unique && !index.partialFilterExpression && same(index.key, key);
const correctPartial = index => index.name === partialName && index.unique && same(index.key, key) && same(index.partialFilterExpression, { allocationId: null });
async function snapshot(db) {
  const hash = createHash('sha256'); let documents = 0;
  for await (const row of db.collection('timetables').find({}, { raw: true }).sort({ _id: 1 })) { hash.update(row); documents++; }
  return { documents, digest: hash.digest('hex') };
}
async function inspect(db) {
  const indexes = await db.collection('timetables').indexes();
  const duplicates = await db.collection('timetables').aggregate([{ $match: { allocationId: null } }, { $group: { _id: { universityId: '$universityId', classId: '$classId', day: '$day', startTime: '$startTime' }, count: { $sum: 1 } } }, { $match: { count: { $gt: 1 } } }, { $count: 'groups' }]).toArray();
  if (duplicates[0]?.groups) throw new Error('Legacy timetable collisions require explicit repair before migration.');
  const installed = indexes.find(index => index.name === partialName);
  if (installed && !correctPartial(installed)) throw new Error('Unexpected legacy partial-index definition; aborting.');
  const old = indexes.filter(oldUnique);
  if (old.length > 1) throw new Error('Unexpected duplicate old timetable indexes; aborting.');
  return { database: db.databaseName, collection: 'timetables', migration: 'phase4-M06-M07-v1', before: await snapshot(db), indexes, oldIndexName: old[0]?.name || null, newIndex: { name: partialName, key, unique: true, partialFilterExpression: { allocationId: null } }, alreadyApplied: Boolean(installed && !old.length) };
}
async function apply(db, plan) {
  if (db.databaseName !== plan.database || plan.collection !== 'timetables' || plan.migration !== 'phase4-M06-M07-v1') throw new Error('Migration target/manifest mismatch.');
  const current = await inspect(db);
  if (current.alreadyApplied) return { noOp: true, preserved: await snapshot(db) };
  if (!same(current.before, plan.before) || !same(current.indexes, plan.indexes)) throw new Error('Timetable data/indexes changed after review; aborting.');
  const collection = db.collection('timetables');
  await collection.createIndex(key, { name: partialName, unique: true, partialFilterExpression: { allocationId: null } });
  await collection.createIndex({ universityId: 1, classId: 1, isActive: 1, validFrom: 1 }, { name: rangeName });
  if (!same(await snapshot(db), plan.before)) throw new Error('Data changed during preparation; stronger partial index retained, old index not removed.');
  if (plan.oldIndexName) await collection.dropIndex(plan.oldIndexName);
  const result = await inspect(db);
  if (!result.alreadyApplied || !same(result.before, plan.before)) throw new Error('Postflight mismatch; stop application writers and repair forward.');
  return { noOp: false, preserved: result.before };
}
async function rollback(db, plan) {
  if (db.databaseName !== plan.database || !same(await snapshot(db), plan.before)) throw new Error('Refusing rollback over later timetable changes.');
  if (await db.collection('universities').countDocuments({ teachingPolicyVersion: 4 })) throw new Error('Activated universities require forward repair; rollback is unsafe.');
  if (!plan.oldIndexName) throw new Error('No old index was present in this manifest.');
  await db.collection('timetables').createIndex(key, { name: plan.oldIndexName, unique: true });
  if (!plan.indexes.some(index => index.name === partialName)) await db.collection('timetables').dropIndex(partialName);
  if (!plan.indexes.some(index => index.name === rangeName)) await db.collection('timetables').dropIndex(rangeName);
  return { preserved: await snapshot(db) };
}
module.exports = { inspect, apply, rollback, snapshot };
