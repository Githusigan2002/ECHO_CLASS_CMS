import { createHash } from 'node:crypto';
import type { Connection, mongo } from 'mongoose';
import { disposableTarget, requireDisposableMarker } from '../testing/disposableDatabase.js';
import { identityPreflight } from './identityPreflight.js';

type Mapping = { collection: 'students' | 'lecturers'; profileId: mongo.ObjectId; userId: mongo.ObjectId; expectedUserId: mongo.ObjectId | null };
const digest = (row: unknown) => createHash('sha256').update(JSON.stringify(row)).digest('hex');
const journalName = '_echo_identity_reconciliation';
async function checkedDb(connection: Connection) {
  // Existing-data apply remains disabled until an independently reviewed deployment.
  await requireDisposableMarker(connection, disposableTarget());
  return connection.db!;
}

/** Apply only explicitly reviewed links to EXISTING accounts. Never invent credentials. */
export async function applyReviewedIdentityLinks(connection: Connection, migrationId: string, mappings: Mapping[]) {
  const db = await checkedDb(connection);
  if (!/^[a-z0-9-]{1,80}$/.test(migrationId) || !mappings.length) throw new Error('A migration ID and explicit mappings are required.');
  const report = await identityPreflight(db);
  if (report.exceptions.some(row => /duplicate|ambiguous-login|noncanonical|unrecognized-role/.test(row.reason))) throw new Error('Identity preflight found collisions or unreviewed normalization. No apply writes are permitted.');
  const profiles = new Set<string>(), users = new Set<string>();
  for (const mapping of mappings) {
    if (!['students', 'lecturers'].includes(mapping.collection) || !mapping.profileId || !mapping.userId || profiles.has(`${mapping.collection}:${mapping.profileId}`) || users.has(String(mapping.userId))) throw new Error('Ambiguous mapping manifest.');
    profiles.add(`${mapping.collection}:${mapping.profileId}`); users.add(String(mapping.userId));
  }
  const session = await connection.startSession();
  try {
    let changed = 0;
    await session.withTransaction(async () => {
      changed = 0;
      const prepared = [];
      // Preflight EVERY mapping before the first update/provenance insert.
      for (const mapping of mappings) {
        const collection = db.collection<any>(mapping.collection);
        const before = await collection.findOne({ _id: mapping.profileId }, { session });
        const user = await db.collection('users').findOne({ _id: mapping.userId }, { session });
        const journalId = `${migrationId}:${mapping.collection}:${mapping.profileId}`;
        const existing = await db.collection<any>(journalName).findOne({ _id: journalId }, { session });
        if (existing?.state === 'applied' && String(before?.userId) === String(mapping.userId)) continue;
        if (existing || !before || !user || user.role !== (mapping.collection === 'students' ? 'student' : 'lecturer') || String(user.universityId) !== String(before.universityId)) throw new Error('An identity mapping has an incompatible account, tenant or provenance.');
        if (String(before.userId ?? '') !== String(mapping.expectedUserId ?? '')) throw new Error('Identity source changed since review.');
        for (const name of ['students', 'lecturers']) {
          const linked = await db.collection(name).findOne({ userId: mapping.userId }, { session });
          if (linked && (name !== mapping.collection || String(linked._id) !== String(mapping.profileId))) throw new Error('Target account is already linked to another profile.');
        }
        if (String(before.userId) !== String(mapping.userId)) prepared.push({ mapping, before, journalId });
      }
      for (const { mapping, before, journalId } of prepared) {
        const after = { ...before, userId: mapping.userId, updatedAt: new Date() };
        await db.collection<any>(mapping.collection).replaceOne({ _id: mapping.profileId }, after, { session });
        await db.collection<any>(journalName).insertOne({ _id: journalId, migrationId, collection: mapping.collection, profileId: mapping.profileId, before, afterHash: digest(after), state: 'applied' }, { session });
        changed++;
      }
    });
    return { changed };
  } finally { await session.endSession(); }
}

/** Restore only untouched migration-owned links; never delete accounts or academic data. */
export async function rollbackReviewedIdentityLinks(connection: Connection, migrationId: string) {
  const db = await checkedDb(connection), session = await connection.startSession();
  try {
    let restored = 0;
    await session.withTransaction(async () => {
      restored = 0;
      const entries = await db.collection<any>(journalName).find({ migrationId, state: 'applied' }, { session }).toArray();
      for (const entry of entries) {
        if (!['students', 'lecturers'].includes(entry.collection)) throw new Error('Invalid migration provenance.');
        const current = await db.collection(entry.collection).findOne({ _id: entry.profileId }, { session });
        if (!current || digest(current) !== entry.afterHash) throw new Error('A migration-owned profile has changed; rollback refused without overwriting later work.');
      }
      for (const entry of entries) {
        await db.collection<any>(entry.collection).replaceOne({ _id: entry.profileId }, entry.before, { session });
        await db.collection<any>(journalName).updateOne({ _id: entry._id, state: 'applied' }, { $set: { state: 'rolled_back' } }, { session });
        restored++;
      }
    });
    return { restored };
  } finally { await session.endSession(); }
}
