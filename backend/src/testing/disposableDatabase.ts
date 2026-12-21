import type { Connection } from 'mongoose';

export const TEST_MARKER_COLLECTION = '_echo_phase1_owner';
export const TEST_MARKER_ID = 'echo-class-phase1';

export interface DisposableTarget { uri: string; database: string; token: string }
interface OwnershipMarker { _id: string; token: string; database: string; purpose: string; demoSeedComplete?: boolean; demoSeedState?: 'in_progress' | 'complete' }

// This guard deliberately supports loopback test servers only. It never reads .env
// and never falls back to the application's MONGODB_URI or a default database.
export function disposableTarget(env: NodeJS.ProcessEnv = process.env): DisposableTarget {
  if (env.NODE_ENV !== 'test') throw new Error('Disposable fixtures require NODE_ENV=test.');
  const uri = env.TEST_MONGODB_URI;
  const database = env.TEST_DB_NAME;
  const token = env.TEST_DB_TOKEN;
  if (!uri || !database || !token) throw new Error('TEST_MONGODB_URI, TEST_DB_NAME and TEST_DB_TOKEN are required.');
  if (!/^echo_class_phase1_[a-f0-9]{24}$/.test(database)) throw new Error('Refusing a database outside the Phase 1 disposable namespace.');
  if (!/^[a-f0-9]{64}$/.test(token)) throw new Error('The disposable database ownership token is invalid.');
  const match = /^mongodb:\/\/([^/?]+)\/([^/?]+)(?:\?([^#]*))?$/.exec(uri);
  if (!match || match[2] !== database || match[1].split(',').some(host => !/^(127\.0\.0\.1|localhost):\d+$/.test(host))) {
    throw new Error('Only an explicitly named loopback MongoDB test URI is permitted.');
  }
  // Reject options that could silently select a different database or connection target.
  const options = new URLSearchParams(match[3]);
  for (const key of options.keys()) if (!['replicaSet', 'directConnection'].includes(key)) throw new Error('Unexpected disposable URI option.');
  if (uri === env.MONGODB_URI) throw new Error('The test URI must be independent of MONGODB_URI.');
  return { uri, database, token };
}

function checkedDatabase(connection: Connection, target: DisposableTarget) {
  if (!connection.db || connection.name !== target.database) throw new Error('Connected database does not match the checked disposable target.');
  return connection.db;
}

export async function requireDisposableMarker(connection: Connection, target: DisposableTarget): Promise<void> {
  const db = checkedDatabase(connection, target);
  const marker = await db.collection<OwnershipMarker>(TEST_MARKER_COLLECTION).findOne({ _id: TEST_MARKER_ID });
  if (!marker || marker.token !== target.token || marker.database !== target.database || marker.purpose !== TEST_MARKER_ID) {
    throw new Error('Disposable database ownership marker is missing or does not match. No writes are permitted.');
  }
}

// Only the fixture owner may claim a new empty database. Never adopt an existing
// application's collections, even if someone accidentally uses the test name.
export async function claimEmptyDisposableDatabase(connection: Connection, target: DisposableTarget): Promise<void> {
  const db = checkedDatabase(connection, target);
  const collections = await db.listCollections({}, { nameOnly: true }).toArray();
  if (collections.length) { await requireDisposableMarker(connection, target); return; }
  await db.collection<OwnershipMarker>(TEST_MARKER_COLLECTION).insertOne({ _id: TEST_MARKER_ID, token: target.token, database: target.database, purpose: TEST_MARKER_ID });
}

export async function dropDisposableDatabase(connection: Connection, target: DisposableTarget): Promise<void> {
  // Recheck ownership immediately before destructive cleanup.
  await requireDisposableMarker(connection, target);
  await connection.dropDatabase();
}

// Claim once before checking for existing data. A failed/interrupted seed keeps
// its lock: use a fresh disposable database instead of retrying partial writes.
export async function beginDemoSeed(connection: Connection, target: DisposableTarget): Promise<boolean> {
  await requireDisposableMarker(connection, target);
  const markers = checkedDatabase(connection, target).collection<OwnershipMarker>(TEST_MARKER_COLLECTION);
  const owner = { _id: TEST_MARKER_ID, token: target.token, database: target.database, purpose: TEST_MARKER_ID };
  const claimed = await markers.findOneAndUpdate(
    { ...owner, demoSeedComplete: { $ne: true }, demoSeedState: { $exists: false } },
    { $set: { demoSeedState: 'in_progress' } },
  );
  if (claimed) return true;
  const marker = await markers.findOne(owner);
  if (marker?.demoSeedComplete && marker.demoSeedState === 'complete') return false;
  throw new Error('Demo seed is already running or was interrupted. Use a fresh disposable target.');
}

export async function completeDemoSeed(connection: Connection, target: DisposableTarget): Promise<void> {
  await requireDisposableMarker(connection, target);
  const result = await checkedDatabase(connection, target).collection<OwnershipMarker>(TEST_MARKER_COLLECTION).updateOne(
    { _id: TEST_MARKER_ID, token: target.token, database: target.database, purpose: TEST_MARKER_ID, demoSeedState: 'in_progress' },
    { $set: { demoSeedComplete: true, demoSeedState: 'complete' } },
  );
  if (result.matchedCount !== 1) throw new Error('Demo seed completion requires the claimed owner lock.');
}
