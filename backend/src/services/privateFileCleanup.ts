import mongoose from 'mongoose';
import { randomBytes } from 'node:crypto';
import PrivateFile from '../models/PrivateFile.js';
import AuditEvent from '../models/AuditEvent.js';
import { fileParents } from './fileAuthorization.js';
import { privateObjectStore } from './privateFileStore.js';
import { lockAcademicScope } from './academicIntegrity.js';

// Deliberate operator job. No TTL index deletes retained evidence or metadata.
export async function cleanupPrivateFiles(apply = false, now = new Date()) {
  const store = await privateObjectStore();
  const stores = new Map([[store.id, store]]);
  const filesystemId = process.env.PRIVATE_FILES_STORE_ID;
  if (filesystemId && filesystemId !== store.id) {
    stores.set(filesystemId, await privateObjectStore(filesystemId));
  }
  const candidates = await PrivateFile.find({ storeId: { $in: [...stores.keys()] }, expiresAt: { $lte: now }, $or: [{ state: { $in: ['pending', 'ready', 'rejected', 'cancelled'] } }, { state: { $in: ['processing', 'deleting'] }, leaseUntil: { $lt: now } }] }).select('+objectKey +storeId +lease').limit(100).lean();
  const result = { apply, eligible: candidates.length, deleted: 0, retained: 0, failures: 0 };
  if (!apply) return result;
  for (const candidate of candidates) {
    const lease = randomBytes(32).toString('hex'), session = await mongoose.startSession();
    let claimed = false;
    try {
      await session.withTransaction(async () => {
        claimed = false;
        await lockAcademicScope(candidate.universityId, session);
        for (const parent of Object.values(fileParents)) if (await parent.findOne({ fileIds: candidate._id }, null, { session }).select('_id').lean()) { result.retained++; return; }
        const change = await PrivateFile.updateOne({ _id: candidate._id, state: candidate.state, expiresAt: { $lte: now }, ...(candidate.state === 'processing' || candidate.state === 'deleting' ? { leaseUntil: { $lt: now } } : {}) }, { $set: { state: 'deleting', lease, leaseUntil: new Date(Date.now() + 120000) } }, { session });
        if (change.modifiedCount !== 1) return;
        await new AuditEvent({ actorKind: 'migration', scope: candidate.resource === 'harassment-reports' ? 'sensitive' : 'tenant', universityId: candidate.universityId, action: 'file.cleanup_claimed', resourceType: 'private_file', resourceId: candidate._id }).save({ session });
        claimed = true;
      });
      if (!claimed) continue;
      await stores.get(candidate.storeId)!.remove(candidate.objectKey);
      await session.withTransaction(async () => {
        const deleted = await PrivateFile.updateOne({ _id: candidate._id, state: 'deleting', lease }, { $set: { state: 'deleted', deletedAt: new Date() }, $unset: { lease: 1, leaseUntil: 1 } }, { session });
        if (deleted.modifiedCount !== 1) throw new Error('Cleanup lease changed.');
        await new AuditEvent({ actorKind: 'migration', scope: candidate.resource === 'harassment-reports' ? 'sensitive' : 'tenant', universityId: candidate.universityId, action: 'file.cleaned', resourceType: 'private_file', resourceId: candidate._id }).save({ session });
      });
      result.deleted++;
    } catch { result.failures++; }
    finally { await session.endSession(); }
  }
  return result;
}
