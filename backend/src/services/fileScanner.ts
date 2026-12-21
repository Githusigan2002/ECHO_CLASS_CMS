import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { RequestError } from '../middleware/accessControl.js';
import fs from 'node:fs/promises';
const execute = promisify(execFile);

export async function scanPrivateFile(file: string): Promise<string> {
  const kind = process.env.FILE_SCANNER_KIND, executable = process.env.FILE_SCANNER_PATH;
  if (!executable || !path.isAbsolute(executable) || !['defender', 'clamav'].includes(kind || '')) throw new RequestError(503, 'File scanning is unavailable. Your upload has not been attached.');
  if (kind === 'defender' && path.basename(executable).toLowerCase() !== 'mpcmdrun.exe' || kind === 'clamav' && !/^clamscan(?:\.exe)?$/i.test(path.basename(executable))) throw new RequestError(503, 'File scanner configuration is invalid.');
  const args = kind === 'defender' ? ['-Scan', '-ScanType', '3', '-File', file, '-DisableRemediation'] : ['--no-summary', '--alert-exceeds-max=yes', '--max-filesize=11M', '--max-scansize=22M', file];
  let evidence = kind!;
  if (process.env.TEST_CLAMAV_DATABASE) {
    // CI uses an explicit deterministic signature set, never a production
    // fallback. It requires both the real DB marker and the owned file root.
    try {
      const mongoose = (await import('mongoose')).default;
      const guard = await import('../testing/disposableDatabase.js');
      const target = guard.disposableTarget(); await guard.requireDisposableMarker(mongoose.connection, target);
      const root = await fs.realpath(process.env.PRIVATE_FILES_ROOT!), database = await fs.realpath(process.env.TEST_CLAMAV_DATABASE);
      if (kind !== 'clamav' || database !== path.join(root, 'fixture-signatures.ndb')) throw new Error();
      args.unshift(`--database=${database}`); evidence = 'clamav-fixture-signatures';
    } catch { throw new RequestError(503, 'Test scanner signatures require an owned disposable verification environment.'); }
  }
  try { await execute(executable, args, { windowsHide: true, timeout: 60000, maxBuffer: 64 * 1024 }); return evidence; }
  catch (error) {
    const code = (error as { code?: unknown }).code;
    if (kind === 'clamav' && code === 1 || kind === 'defender' && code === 2) throw new RequestError(422, 'The security scanner did not clear this file. It cannot be attached.');
    throw new RequestError(503, 'File scanning did not complete. Your upload has not been attached; retry later.');
  }
}
