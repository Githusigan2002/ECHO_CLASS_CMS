import { Router, raw, type Request, type Response, type NextFunction } from 'express';
import { protect, authorizeRoles, type AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { maintenanceGuard } from '../middleware/maintenanceMiddleware.js';
import { RequestError } from '../middleware/accessControl.js';
import { createFileIntent, fileView, storeFileContent, ownedUpload, attachedFile, cancelFile, downloadFile, auditCaseFileRead } from '../services/privateFiles.js';
import { MAX_FILE_SIZE } from '../services/privateFileStore.js';

const router = Router();
router.use(protect, maintenanceGuard, authorizeRoles('university_admin', 'lecturer', 'student'));
router.use((_req, res, next) => { res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' }); next(); });
router.post('/intents', async (req: AuthenticatedRequest, res) => { const file = await createFileIntent(req); res.status(201).json({ success: true, data: fileView(file) }); });
let activeUploads = 0;
router.put('/:id/content', async (req: AuthenticatedRequest, res, next) => {
  await ownedUpload(req, req.params.id);
  if (req.headers['content-type']?.split(';')[0] !== 'application/octet-stream') throw new RequestError(415, 'Upload file bytes as application/octet-stream.');
  if (Number(req.headers['content-length']) > MAX_FILE_SIZE) throw new RequestError(413, 'The file exceeds 10 MiB.');
  if (activeUploads >= 2) { res.setHeader('Retry-After', '5'); throw new RequestError(429, 'Upload processing is busy. Retry shortly.'); }
  activeUploads++; let released = false;
  const release = () => { if (!released) { activeUploads--; released = true; } };
  res.locals.releaseFileUpload = release;
  res.once('close', () => { if (!res.locals.processingFile) release(); }); res.once('finish', release); next();
}, raw({ type: 'application/octet-stream', limit: MAX_FILE_SIZE }), async (req: AuthenticatedRequest, res) => {
  res.locals.processingFile = true;
  try { const file = await storeFileContent(req); res.json({ success: true, data: fileView(file) }); }
  finally { res.locals.releaseFileUpload(); }
});
router.get('/:id', async (req: AuthenticatedRequest, res) => {
  let file;
  try { file = await attachedFile(req, req.params.id); } catch { file = await ownedUpload(req, req.params.id); }
  await auditCaseFileRead(req, file);
  res.json({ success: true, data: fileView(file) });
});
router.delete('/:id', async (req: AuthenticatedRequest, res) => { res.json({ success: true, data: fileView(await cancelFile(req, req.params.id)) }); });
router.get('/:id/content', async (req: AuthenticatedRequest, res) => {
  const { file, bytes } = await downloadFile(req);
  res.set({ 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="download${file.name.slice(file.name.lastIndexOf('.'))}"; filename*=UTF-8''${encodeURIComponent(file.name).replace(/['()*]/g, character => '%' + character.charCodeAt(0).toString(16))}`, 'Content-Security-Policy': "sandbox; default-src 'none'", 'Content-Length': String(bytes.length) });
  res.send(bytes);
});
router.use((error: any, _req: Request, res: Response, next: NextFunction) => { if (error?.type === 'entity.too.large') { res.status(413).json({ success: false, message: 'The file exceeds 10 MiB.' }); return; } if (error?.type === 'request.aborted') { res.status(400).json({ success: false, message: 'The upload was interrupted. Retry the original file.' }); return; } next(error); });
export default router;
