import mongoose, { type ClientSession } from 'mongoose';
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { AccessDenied, RequestError } from '../middleware/accessControl.js';
import PrivateFile, { type FileResource } from '../models/PrivateFile.js';
import { recordAudit } from './audit.js';
import { lockAcademicScope } from './academicIntegrity.js';
import { fileResource, fileParents, validId, uploadContext, sameContext, scopedFileParent, rawFileIds, asId } from './fileAuthorization.js';
import { fileDescription, inspectPrivateObject } from './fileValidation.js';
import { privateObjectStore } from './privateFileStore.js';
import { scanPrivateFile } from './fileScanner.js';
import { lockCaseHandler } from './caseAccess.js';

const secrets = '+objectKey +storeId +sha256 +requestKey +lease';
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
export const fileView = (file: any) => ({ _id: String(file._id), name: file.name, size: file.size, mediaType: file.mediaType, state: file.state, expiresAt: file.state === 'attached' ? null : file.expiresAt, downloadAvailable: file.state === 'attached' && !file.detachedAt });
async function mutation<T>(req: AuthenticatedRequest, action: string, fileId: unknown, run: (session: ClientSession) => Promise<T>, resource: FileResource): Promise<T> {
  const session = await mongoose.startSession();
  let result!: T;
  try { await session.withTransaction(async () => { await lockAcademicScope(req.user!.universityId, session, true); result = await run(session); await recordAudit(req, { scope: resource === 'harassment-reports' ? 'sensitive' : 'tenant', universityId: req.user!.universityId, action, resourceType: 'private_file', resourceId: fileId }, session); }); return result; }
  finally { await session.endSession(); }
}
export async function ownedUpload(req: AuthenticatedRequest, id: unknown) {
  const file = await PrivateFile.findOne({ _id: validId(id), universityId: req.user!.universityId, ownerUserId: req.user!.id }).select(secrets).lean();
  if (!file) throw new AccessDenied();
  const resource = fileResource(file.resource);
  const record = file.parentId ? await scopedFileParent(req, resource, file.parentId) : undefined;
  if (!sameContext(file.context, await uploadContext(req, resource, file.context, record))) throw new AccessDenied();
  return file;
}
export async function createFileIntent(req: AuthenticatedRequest) {
  const input = req.body as Record<string, any>, resource = fileResource(input.resource);
  const description = fileDescription(input.name, input.size, input.sha256);
  if (typeof input.requestKey !== 'string' || !/^[a-zA-Z0-9_-]{16,80}$/.test(input.requestKey)) throw new RequestError(400, 'A unique upload request key is required.');
  const record = input.recordId ? await scopedFileParent(req, resource, input.recordId) : undefined;
  const context = await uploadContext(req, resource, input, record);
  const store = await privateObjectStore();
  const existing = await PrivateFile.findOne({ universityId: req.user!.universityId, ownerUserId: req.user!.id, requestKey: input.requestKey }).select(secrets).lean();
  const matches = (file: any) => file.name === description.name && file.size === description.size && file.sha256 === description.sha256 && file.resource === resource && sameContext(file.context, context) && (!record || !file.parentId || String(file.parentId) === String(record._id));
  if (existing) { if (!matches(existing)) throw new RequestError(409, 'This upload request key belongs to different content or a different target.'); return existing; }
  const id = new mongoose.Types.ObjectId();
  return mutation(req, 'file.intent_created', id, async session => {
    const currentRecord = input.recordId ? await scopedFileParent(req, resource, input.recordId) : undefined;
    if (!sameContext(context, await uploadContext(req, resource, input, currentRecord))) throw new AccessDenied();
    const duplicate = await PrivateFile.findOne({ universityId: req.user!.universityId, ownerUserId: req.user!.id, requestKey: input.requestKey }, null, { session }).select(secrets).lean();
    if (duplicate) { if (!matches(duplicate)) throw new RequestError(409, 'This upload request is already in use.'); return duplicate; }
    if (await PrivateFile.countDocuments({ universityId: req.user!.universityId, ownerUserId: req.user!.id, state: { $in: ['pending', 'processing', 'ready'] }, expiresAt: { $gt: new Date() } }).session(session) >= 20) throw new RequestError(429, 'Finish or cancel an earlier upload before starting another.');
    const capacity = Number(process.env.PRIVATE_FILES_MAX_TENANT_BYTES || 1024 * 1024 * 1024);
    if (!Number.isSafeInteger(capacity) || capacity < 10 * 1024 * 1024) throw new RequestError(503, 'Private storage capacity is not configured correctly.');
    const usage = await PrivateFile.aggregate([{ $match: { universityId: req.user!.universityId, state: { $nin: ['deleted', 'rejected', 'cancelled'] } } }, { $group: { _id: null, bytes: { $sum: '$size' } } }]).session(session);
    if (Number(usage[0]?.bytes || 0) + description.size > capacity) throw new RequestError(429, 'Your university private file capacity has been reached. Contact its administrator.');
    const file = new PrivateFile({ _id: id, universityId: req.user!.universityId, ownerUserId: req.user!.id, resource, context, ...(record ? { parentId: record._id } : {}), requestKey: input.requestKey, objectKey: randomBytes(32).toString('hex'), storeId: store.id, ...description, state: 'pending', expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) });
    await file.save({ session }); return file;
  }, resource);
}
export async function storeFileContent(req: AuthenticatedRequest) {
  const file = await ownedUpload(req, req.params.id);
  if (!Buffer.isBuffer(req.body) || req.body.length !== file.size || hash(req.body) !== file.sha256) throw new RequestError(400, 'The received file does not match its declared size and checksum. Retry the original file.');
  if (['ready', 'attached'].includes(file.state)) return file;
  if (!['pending', 'processing'].includes(file.state) || file.expiresAt <= new Date()) throw new RequestError(409, 'This upload is cancelled, expired or rejected. Choose the file again.');
  const store = await privateObjectStore(file.storeId);
  const lease = randomBytes(32).toString('hex');
  const claimed = await PrivateFile.updateOne({ _id: file._id, $or: [{ state: 'pending' }, { state: 'processing', leaseUntil: { $lt: new Date() } }] }, { $set: { state: 'processing', lease, leaseUntil: new Date(Date.now() + 120000) } });
  if (claimed.modifiedCount !== 1) throw new RequestError(409, 'This file is already being processed. Retry after it finishes.');
  try {
    const localPath = store.localPath;
    const staging = localPath ? undefined : await fs.mkdtemp(path.join(tmpdir(), 'echo-scan-'));
    const scanPath = staging ? path.join(staging, file.objectKey) : await localPath!(file.objectKey);
    let scanner: string;
    let mediaType: string;
    try {
      if (staging) await fs.writeFile(scanPath, req.body, { flag: 'wx', mode: 0o600 });
      else await store.put(file.objectKey, req.body);
      scanner = await scanPrivateFile(scanPath);
      mediaType = await inspectPrivateObject(file.name, scanPath);
      // Publish to remote storage only after scanning and checking the staged bytes.
      const scanned = staging ? await fs.readFile(scanPath) : await store.read(file.objectKey);
      if (hash(scanned) !== file.sha256) throw new RequestError(422, 'The scanned object no longer matches the uploaded file.');
      if (staging) await store.put(file.objectKey, scanned);
    } finally {
      if (staging) {
        await fs.rm(scanPath, { force: true });
        await fs.rmdir(staging);
      }
    }
    await ownedUpload(req, file._id);
    return await mutation(req, 'file.scanned', file._id, async session => {
      await ownedUpload(req, file._id);
      const ready = await PrivateFile.findOneAndUpdate({ _id: file._id, state: 'processing', lease, expiresAt: { $gt: new Date() } }, { $set: { state: 'ready', mediaType, scanner, scannedAt: new Date() }, $unset: { lease: 1, leaseUntil: 1 } }, { returnDocument: 'after', session });
      if (!ready) throw new RequestError(409, 'The upload changed while it was being scanned.'); return ready;
    }, fileResource(file.resource));
  } catch (error) {
    const rejected = error instanceof RequestError && [415, 422].includes(error.status);
    await PrivateFile.updateOne({ _id: file._id, state: 'processing', lease }, { $set: { state: rejected ? 'rejected' : 'pending' }, $unset: { lease: 1, leaseUntil: 1 } });
    if (store.localPath) {
      try { await store.remove(file.objectKey); } catch { /* Cleanup retries unattached objects. */ }
    }
    if (error instanceof RequestError || error instanceof AccessDenied) throw error;
    throw new RequestError(503, 'Private upload processing failed. No attachment was saved; retry later.');
  }
}
export async function bindPrivateFiles(req: AuthenticatedRequest, resourceName: string, body: Record<string, any>, existing: any, id: unknown, session: ClientSession) {
  if (!(resourceName in fileParents)) return;
  const resource = resourceName as FileResource;
  if (resource === 'resources' && Object.hasOwn(body, 'externalUrl') && body.externalUrl) {
    try { const url = new URL(body.externalUrl); if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || String(body.externalUrl).length > 2048) throw new Error(); body.externalUrl = url.href; }
    catch { throw new RequestError(400, 'Provide a valid HTTP or HTTPS public learning-resource link without credentials.'); }
  }
  if (req.body.fileUrl || Array.isArray(req.body.evidenceUrls) && req.body.evidenceUrls.length) throw new RequestError(400, 'Private file URLs are no longer accepted. Upload and attach a verified private file.');
  delete body.fileUrl; delete body.evidenceUrls;
  if (!Object.hasOwn(body, 'fileIds')) return;
  const ids = rawFileIds(body.fileIds, resource === 'harassment-reports' ? 5 : 1);
  const combined = { ...(existing || {}), ...body };
  const context = await uploadContext(req, resource, combined, existing ? combined : undefined);
  const files = await PrivateFile.find({ _id: { $in: ids }, universityId: req.user!.universityId }, null, { session }).select(secrets).lean();
  if (files.length !== ids.length) throw new AccessDenied('One of the selected private files is unavailable.');
  for (const file of files) {
    if (file.resource !== resource || !sameContext(file.context, context)) throw new AccessDenied('The private file belongs to a different task, class or purpose.');
    if (file.state === 'attached' && String(file.parentId) === asId(id) && (existing?.fileIds || []).some((old: unknown) => asId(old) === String(file._id))) continue;
    if (String(file.ownerUserId) !== req.user!.id || file.state !== 'ready' || file.expiresAt <= new Date() || file.parentId && String(file.parentId) !== asId(id)) throw new AccessDenied('Only your completed, unexpired uploads can be attached here.');
    const store = await privateObjectStore(file.storeId);
    const actual = await store.read(file.objectKey);
    if (actual.length !== file.size || hash(actual) !== file.sha256) throw new RequestError(503, 'The selected private file is missing or changed. Upload it again.');
    const result = await PrivateFile.updateOne({ _id: file._id, state: 'ready' }, { $set: { state: 'attached', parentId: id, attachedAt: new Date() } }, { session });
    if (result.modifiedCount !== 1) throw new RequestError(409, 'The selected file was attached by another request.');
  }
  const retained = (existing?.fileIds || []).filter((old: unknown) => !ids.includes(asId(old)));
  if (retained.length) await PrivateFile.updateMany({ _id: { $in: retained }, universityId: req.user!.universityId, state: 'attached', parentId: asId(id) }, { $set: { detachedAt: new Date() } }, { session });
  body.fileIds = ids;
}
export function hideLegacyFiles(value: Record<string, any>, resource: string) {
  if (!(resource in fileParents)) return value;
  const legacyFileCount = Number(Boolean(value.fileUrl)) + (Array.isArray(value.evidenceUrls) ? value.evidenceUrls.filter(Boolean).length : 0);
  delete value.fileUrl; delete value.evidenceUrls;
  value.legacyFileCount = legacyFileCount;
  return value;
}
export async function attachedFile(req: AuthenticatedRequest, id: unknown) {
  const file = await PrivateFile.findOne({ _id: validId(id), universityId: req.user!.universityId, state: 'attached' }).select(secrets).lean();
  if (!file?.parentId) throw new AccessDenied();
  const parent = await scopedFileParent(req, fileResource(file.resource), file.parentId);
  if (!(parent.fileIds || []).some((reference: unknown) => asId(reference) === String(file._id))) throw new AccessDenied();
  return file;
}
export async function auditCaseFileRead(req: AuthenticatedRequest, file: any) {
  if (file.resource !== 'harassment-reports') return;
  await mutation(req, 'file.read', file._id, async session => {
    if (req.user!.role === 'university_admin') await lockCaseHandler(req, session);
    if (file.parentId) await attachedFile(req, file._id);
    else if (String(file.ownerUserId) !== req.user!.id) throw new AccessDenied();
  }, 'harassment-reports');
}
export async function cancelFile(req: AuthenticatedRequest, id: unknown) {
  const file = await ownedUpload(req, id);
  if (file.state === 'cancelled') return file;
  const cancelled = await mutation(req, 'file.cancelled', file._id, async session => {
    const cancelled = await PrivateFile.findOneAndUpdate({ _id: file._id, state: { $in: ['pending', 'ready', 'rejected'] } }, { $set: { state: 'cancelled', cancelledAt: new Date() } }, { returnDocument: 'after', session });
    if (!cancelled) throw new RequestError(409, 'Attached or processing files cannot be cancelled.'); return cancelled;
  }, fileResource(file.resource));
  try { const store = await privateObjectStore(file.storeId); await store.remove(file.objectKey); } catch { /* The orphan job retries cleanup later. */ }
  return cancelled;
}
export async function downloadFile(req: AuthenticatedRequest) {
  const file = await attachedFile(req, req.params.id), store = await privateObjectStore(file.storeId);
  const bytes = await store.read(file.objectKey);
  if (bytes.length !== file.size || hash(bytes) !== file.sha256) throw new RequestError(503, 'Private file integrity verification failed.');
  const session = await mongoose.startSession();
  try { await session.withTransaction(async () => {
    await lockAcademicScope(req.user!.universityId, session, true);
    await attachedFile(req, file._id);
    if (file.resource === 'harassment-reports' && req.user!.role === 'university_admin') await lockCaseHandler(req, session);
    await recordAudit(req, { scope: file.resource === 'harassment-reports' ? 'sensitive' : 'tenant', universityId: req.user!.universityId, action: 'file.downloaded', resourceType: 'private_file', resourceId: file._id }, session);
  }); } finally { await session.endSession(); }
  return { file, bytes };
}
