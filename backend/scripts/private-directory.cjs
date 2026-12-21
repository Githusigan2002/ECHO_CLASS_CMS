const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
// Restrict BEFORE writing before-images, credentials or backups. chmod alone
// does not establish a private Windows ACL.
function createProtectedDirectory(directory) {
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  if (process.platform === 'win32') {
    const identity = execFileSync('whoami.exe', ['/user', '/fo', 'csv', '/nh'], { encoding: 'utf8', windowsHide: true });
    const sid = identity.match(/S-1-\d+(?:-\d+)+/)?.[0];
    if (!sid) throw new Error('Cannot identify backup owner SID.');
    execFileSync('icacls.exe', [directory, '/inheritance:r', '/grant:r', `*${sid}:(OI)(CI)F`, '*S-1-5-18:(OI)(CI)F'], { windowsHide: true, stdio: 'pipe' });
  } else fs.chmodSync(directory, 0o700);
}
module.exports = { createProtectedDirectory };
