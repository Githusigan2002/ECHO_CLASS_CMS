import fs from 'node:fs/promises';
import { inspectFile } from './fileValidation.js';
import { MAX_FILE_SIZE } from './privateFileStore.js';
import { RequestError } from '../middleware/accessControl.js';

try {
  const file = process.argv[2], name = process.argv[3];
  if (!file || !name) throw new Error();
  const info = await fs.stat(file);
  if (!info.isFile() || info.size <= 0 || info.size > MAX_FILE_SIZE) throw new RequestError(422, 'Invalid file size.');
  const mediaType = await inspectFile(name, await fs.readFile(file));
  process.stdout.write(JSON.stringify({ valid: true, mediaType }));
} catch (error) {
  process.exitCode = error instanceof RequestError && error.status === 422 ? 2 : 1;
}
