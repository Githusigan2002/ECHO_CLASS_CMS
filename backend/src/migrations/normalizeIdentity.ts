import { realpath, writeFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, relative, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { identityPreflight } from './identityPreflight.js';

async function run() {
  // Refuse legacy apply before reading credentials or making any connection.
  if (process.argv.includes('--apply')) {
    console.error('Identity apply is disabled. Review preflight, approved mappings, backup/restore and rollback before authorizing existing-data writes.');
    process.exitCode = 1;
    return;
  }
  const uri = process.env.IDENTITY_PREFLIGHT_URI;
  const database = process.env.IDENTITY_PREFLIGHT_DB;
  if (!uri || !database) {
    console.error('Explicit IDENTITY_PREFLIGHT_URI and IDENTITY_PREFLIGHT_DB are required. Use read-only credentials; there is no application URI fallback.');
    process.exitCode = 1;
    return;
  }
  const connection = await mongoose.createConnection(uri, { dbName: database, autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 5000 }).asPromise();
  try {
    const report = await identityPreflight(connection.db!);
    const output = process.env.IDENTITY_PREFLIGHT_PRIVATE_REPORT;
    if (output) {
      if (!isAbsolute(output)) throw new Error('Private report path must be absolute.');
      const destination = join(await realpath(dirname(output)), basename(output));
      const root = await realpath(fileURLToPath(new URL('../../../', import.meta.url)));
      const fromWorkspace = relative(root, destination);
      if (fromWorkspace !== '..' && !fromWorkspace.startsWith(`..${sep}`) && !isAbsolute(fromWorkspace)) throw new Error('Private reports must be outside the repository.');
      await writeFile(destination, JSON.stringify(report, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    }
    // Public output never includes emails, credentials or private exception IDs.
    console.log(JSON.stringify({ mode: report.mode, counts: report.counts, exceptionCounts: report.exceptionCounts, privateReportWritten: Boolean(output), applyAllowed: false }, null, 2));
    if (report.exceptions.length) process.exitCode = 2;
  } finally { await connection.close(); }
}

run().catch(() => {
  console.error('Identity preflight refused or failed. No apply writes were performed. Check the explicit read-only target and private-report path.');
  process.exitCode = 1;
});
