import path from 'node:path';
import { TextDecoder } from 'node:util';
import sharp from 'sharp';
import { PDFDocument, PDFDict, PDFName, PDFArray } from 'pdf-lib';
import { RequestError } from '../middleware/accessControl.js';
import { MAX_FILE_SIZE } from './privateFileStore.js';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const extensions: Record<string, string> = { '.txt': 'text/plain', '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };
export function fileDescription(name: unknown, size: unknown, sha256: unknown) {
  if (typeof name !== 'string' || !name.trim() || name.length > 160 || /[\\/\x00-\x1f\x7f<>:"|?*\u202a-\u202e\u2066-\u2069]/u.test(name) || name !== name.trim() || name.endsWith('.') || /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(name)) throw new RequestError(400, 'Choose a safe file name without paths or control characters.');
  if (!extensions[path.extname(name).toLowerCase()]) throw new RequestError(415, 'Allowed files are PDF, UTF-8 text, PNG and JPEG.');
  if (!Number.isSafeInteger(size) || Number(size) <= 0 || Number(size) > MAX_FILE_SIZE) throw new RequestError(413, 'Choose a nonempty file no larger than 10 MiB.');
  if (typeof sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(sha256)) throw new RequestError(400, 'A SHA-256 file checksum is required.');
  return { name, size: Number(size), sha256, mediaType: extensions[path.extname(name).toLowerCase()]! };
}
export async function inspectFile(name: string, bytes: Buffer): Promise<string> {
  const extension = path.extname(name).toLowerCase();
  try {
    if (extension === '.txt') {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text) || /^\s*(?:<!doctype\s+html|<html|<svg|<script)/i.test(text)) throw new Error();
    } else if (extension === '.pdf') {
      if (!bytes.subarray(0, 5).equals(Buffer.from('%PDF-')) || !bytes.subarray(-1024).toString('latin1').trimEnd().endsWith('%%EOF')) throw new Error();
      const document = await PDFDocument.load(bytes, { throwOnInvalidObject: true, updateMetadata: false });
      if (document.isEncrypted || !document.getPageCount() || document.getPageCount() > 500) throw new Error();
      const forbidden = new Set(['JS', 'JavaScript', 'Launch', 'EmbeddedFile', 'EmbeddedFiles', 'OpenAction', 'AA', 'RichMedia', 'XFA', 'AcroForm', 'SubmitForm', 'GoToR', 'Sound', 'Movie']);
      const visited = new Set<unknown>();
      const inspect = (object: unknown) => {
        if (!object || visited.has(object)) return; visited.add(object);
        if (object instanceof PDFName && forbidden.has(object.decodeText())) throw new Error();
        if (object instanceof PDFDict) for (const [key, value] of object.entries()) { inspect(key); inspect(value); }
        if (object instanceof PDFArray) for (const value of object.asArray()) inspect(value);
        if (object && typeof object === 'object' && 'dict' in object) inspect((object as { dict: unknown }).dict);
      };
      for (const [, object] of document.context.enumerateIndirectObjects()) inspect(object);
    } else {
      const png = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
      if (!(extension === '.png' && png || ['.jpg', '.jpeg'].includes(extension) && jpeg)) throw new Error();
      await sharp(bytes, { failOn: 'warning', limitInputPixels: 16_000_000 }).raw().toBuffer();
    }
    return extensions[extension]!;
  } catch { throw new RequestError(422, 'The file content is invalid, unsupported, encrypted or contains active/embedded content.'); }
}

export async function inspectPrivateObject(name: string, file: string): Promise<string> {
  // Keep untrusted parsers outside the API process, bound their execution, and
  // do not pass database/signing/mail credentials into the parser environment.
  const environment = Object.fromEntries(['PATH', 'Path', 'SystemRoot', 'TEMP', 'TMP'].filter(key => process.env[key]).map(key => [key, process.env[key]!]));
  const sourceMode = fileURLToPath(import.meta.url).endsWith('.ts');
  const worker = fileURLToPath(new URL(sourceMode ? './fileContentWorker.ts' : './fileContentWorker.js', import.meta.url));
  try {
    const loader = sourceMode ? ['--import', 'tsx'] : [];
    const { stdout } = await promisify(execFile)(process.execPath, ['--max-old-space-size=128', ...loader, worker, file, name], {
      cwd: fileURLToPath(new URL('../../', import.meta.url)),
      env: environment, windowsHide: true, timeout: 15000, maxBuffer: 2048,
    });
    const result = JSON.parse(stdout);
    if (!result.valid || !Object.values(extensions).includes(result.mediaType)) throw new Error();
    return result.mediaType;
  } catch (error) {
    if ((error as { code?: unknown }).code === 2) throw new RequestError(422, 'The file is invalid, contains active content or exceeds safe parsing limits.');
    throw new RequestError(503, 'File validation is unavailable. Please retry the upload.');
  }
}
