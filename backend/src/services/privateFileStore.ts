import fs from 'node:fs/promises';
import path from 'node:path';
import { constants } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { RequestError } from '../middleware/accessControl.js';
import { uploadThingStore } from './uploadThingStore.js';

export const MAX_FILE_SIZE = 10 * 1024 * 1024;
export interface PrivateObjectStore { readonly id: string; put(key: string, bytes: Buffer): Promise<void>; read(key: string): Promise<Buffer>; remove(key: string): Promise<void>; localPath?(key: string): Promise<string> }

export async function privateObjectStore(storeId?: string): Promise<PrivateObjectStore> {
  if (storeId && storeId === process.env.PRIVATE_FILES_STORE_ID) return filesystemStore();
  if (process.env.FILE_STORAGE_PROVIDER === 'uploadthing') {
    const store = uploadThingStore(MAX_FILE_SIZE);
    if (!storeId || store.id === storeId) return store;
  } else if (!storeId && process.env.FILE_STORAGE_PROVIDER === 'filesystem') {
    return filesystemStore();
  }
  throw new RequestError(503, 'The requested file storage instance is unavailable.');
}

// No public/static mount, browser-provided paths, URL imports or implicit root.
async function filesystemStore(): Promise<PrivateObjectStore> {
  const configured = process.env.PRIVATE_FILES_ROOT, id = process.env.PRIVATE_FILES_STORE_ID;
  if (!configured || !path.isAbsolute(configured) || !/^[a-f0-9]{64}$/.test(id || '')) throw new RequestError(503, 'Private file storage is not configured.');
  let root: string;
  try {
    const stat = await fs.lstat(configured);
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error();
    root = await fs.realpath(configured);
    const marker = JSON.parse(await fs.readFile(path.join(root, '.echo-private-store.json'), 'utf8'));
    if (marker.version !== 1 || marker.storeId !== id) throw new Error();
    // Reject known application/public locations and a filesystem root.
    if (root === path.parse(root).root || /(?:^|[\\/])(?:public|wwwroot|dist|web|mobile|uploads)(?:[\\/]|$)/i.test(root)) throw new Error();
    if (process.platform !== 'win32' && (stat.mode & 0o077)) throw new Error();
  } catch { throw new RequestError(503, 'Private file storage is unavailable or its ownership marker is invalid.'); }
  const checkedPath = async (key: string) => {
    if (!/^[a-f0-9]{64}$/.test(key)) throw new RequestError(400, 'Invalid private object reference.');
    const directory = path.join(root, key.slice(0, 2));
    await fs.mkdir(directory, { mode: 0o700, recursive: true });
    const info = await fs.lstat(directory);
    if (!info.isDirectory() || info.isSymbolicLink() || await fs.realpath(directory) !== directory) throw new RequestError(503, 'Private object directory is unavailable.');
    return path.join(directory, key);
  };
  const store: PrivateObjectStore = {
    id: id!, localPath: checkedPath,
    async put(key, bytes) {
      const file = await checkedPath(key);
      const temporary = `${file}.${randomBytes(16).toString('hex')}.pending`;
      try {
        const handle = await fs.open(temporary, 'wx', 0o600);
        try { await handle.writeFile(bytes); await handle.sync(); } finally { await handle.close(); }
        // An exclusive link publishes only a fully written object. No overwrite
        // or incomplete final object can occur during interruption/retry.
        try { await fs.link(temporary, file); }
        catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error; const current = await this.read(key); if (!current.equals(bytes)) throw new RequestError(409, 'Private object already exists with different content.'); }
      } finally { try { await fs.unlink(temporary); } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; } }
    },
    async read(key) {
      const file = await checkedPath(key);
      let handle;
      try {
        handle = await fs.open(file, constants.O_RDONLY | (constants.O_NOFOLLOW || 0));
        const info = await handle.stat();
        if (!info.isFile() || info.nlink !== 1 || info.size > MAX_FILE_SIZE) throw new Error();
        return await handle.readFile();
      } catch { throw new RequestError(503, 'The private object is missing or unavailable.'); }
      finally { await handle?.close(); }
    },
    async remove(key) {
      const file = await checkedPath(key), directory = path.dirname(file);
      const names = await fs.readdir(directory);
      for (const name of names.filter(name => name === key || new RegExp(`^${key}\\.[a-f0-9]{32}\\.pending$`).test(name))) {
        try { const target = path.join(directory, name), info = await fs.lstat(target); if (!info.isFile() || info.isSymbolicLink()) throw new Error(); await fs.unlink(target); } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
      }
    },
  };
  return store;
}
