import { createHash } from 'node:crypto';
import { UTApi, UTFile } from 'uploadthing/server';
import { RequestError } from '../middleware/accessControl.js';
import type { PrivateObjectStore } from './privateFileStore.js';

export function uploadThingStore(maxFileSize: number): PrivateObjectStore {
  const token = process.env.UPLOADTHING_TOKEN;
  let appId: string;
  try {
    const config = JSON.parse(Buffer.from(token ?? '', 'base64').toString('utf8'));
    if (typeof config.apiKey !== 'string' || !config.apiKey || typeof config.appId !== 'string' || !/^[a-z0-9-]+$/.test(config.appId)) throw new Error();
    appId = config.appId;
  } catch {
    throw new RequestError(503, 'Set a valid UPLOADTHING_TOKEN on the backend.');
  }

  const api = new UTApi({ token, logLevel: 'None' });
  const id = createHash('sha256').update(`uploadthing:${appId}`).digest('hex');
  const customId = (key: string) => {
    if (!/^[a-f0-9]{64}$/.test(key)) throw new RequestError(400, 'Invalid file object reference.');
    return `echo-${key}`;
  };

  async function readIfPresent(key: string): Promise<Buffer | undefined> {
    const name = customId(key);
    try {
      const response = await fetch(`https://${appId}.ufs.sh/f/${name}`, { signal: AbortSignal.timeout(15000), cache: 'no-store' });
      if (!response.ok || !response.body) {
        await response.body?.cancel();
        if (response.status === 404) return undefined;
        throw new Error();
      }
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > maxFileSize) {
            await reader.cancel();
            throw new Error();
          }
          chunks.push(value);
        }
      } finally {
        reader.releaseLock();
      }
      return Buffer.concat(chunks, size);
    } catch {
      throw new RequestError(503, 'The UploadThing file is unavailable.');
    }
  }

  return {
    id,
    async put(key, bytes) {
      const name = customId(key);
      const existing = await readIfPresent(key);
      if (existing) {
        if (!existing.equals(bytes)) throw new RequestError(409, 'A file with this reference already has different content.');
        return;
      }
      try {
        const file = new UTFile([Uint8Array.from(bytes)], name, { customId: name, type: 'application/octet-stream' });
        const result = await api.uploadFiles(file, { contentDisposition: 'attachment', signal: AbortSignal.timeout(35000) });
        if (result.error || !result.data) throw new Error();
      } catch {
        throw new RequestError(503, 'UploadThing could not store the file. Retry later.');
      }
    },
    async read(key) {
      const bytes = await readIfPresent(key);
      if (!bytes) throw new RequestError(503, 'The UploadThing file was not found.');
      return bytes;
    },
    async remove(key) {
      const name = customId(key);
      try {
        const result = await api.deleteFiles(name, { keyType: 'customId' });
        if (!result.success) throw new Error();
      } catch {
        throw new RequestError(503, 'UploadThing could not remove the file.');
      }
    },
  };
}
