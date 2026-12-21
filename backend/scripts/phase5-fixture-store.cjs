const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const base = path.resolve(__dirname, '../node_modules/.cache/phase5-file-fixtures');
function scanner() {
  if (process.env.TEST_FILE_SCANNER_PATH && process.env.TEST_FILE_SCANNER_KIND) return { FILE_SCANNER_PATH: process.env.TEST_FILE_SCANNER_PATH, FILE_SCANNER_KIND: process.env.TEST_FILE_SCANNER_KIND };
  if (process.platform !== 'win32') return { FILE_SCANNER_PATH: '/usr/bin/clamscan', FILE_SCANNER_KIND: 'clamav' };
  const platform = path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft/Windows Defender/Platform');
  const versions = fs.readdirSync(platform).filter(name => /^\d/.test(name)).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  const executable = versions.map(version => path.join(platform, version, 'MpCmdRun.exe')).find(file => fs.existsSync(file));
  if (!executable) throw new Error('An actual antivirus scanner is required for Phase 5 verification.');
  return { FILE_SCANNER_PATH: executable, FILE_SCANNER_KIND: 'defender' };
}
function fixtureStore(target) {
  if (!/^echo_class_phase1_[a-f0-9]{24}$/.test(target.database) || !/^[a-f0-9]{64}$/.test(target.token)) throw new Error('Explicit disposable owner required for fixture file storage.');
  const directory = path.join(base, target.database), storeId = crypto.randomBytes(32).toString('hex');
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const marker = path.join(directory, '.echo-private-store.json');
  fs.writeFileSync(marker, JSON.stringify({ version: 1, storeId, ownerToken: target.token }), { flag: 'wx', mode: 0o600 });
  const scanning = scanner();
  if (process.env.TEST_CLAMAV_FIXTURE_SIGNATURES === '1') {
    if (process.env.NODE_ENV !== 'test' && !process.env.CI || scanning.FILE_SCANNER_KIND !== 'clamav') throw new Error('Fixture signatures require explicit test/CI ClamAV verification.');
    const pattern = Buffer.from('EICAR-STANDARD-ANTIVIRUS-TEST-FILE').toString('hex');
    const signature = path.join(directory, 'fixture-signatures.ndb');
    fs.writeFileSync(signature, `EicarPhase5Fixture:0:*:${pattern}\n`, { flag: 'wx', mode: 0o600 });
    scanning.TEST_CLAMAV_DATABASE = signature;
    console.log('Phase 5 fixture scanner: actual ClamAV engine with deterministic test signatures; not a full production signature database.');
  }
  return {
    env: { ...scanning, FILE_STORAGE_PROVIDER: 'filesystem', PRIVATE_FILES_ROOT: directory, PRIVATE_FILES_STORE_ID: storeId },
    drop() {
      const resolved = fs.realpathSync(directory), expectedBase = fs.realpathSync(base) + path.sep;
      if (!resolved.startsWith(expectedBase) || path.basename(resolved) !== target.database || JSON.parse(fs.readFileSync(marker, 'utf8')).ownerToken !== target.token) throw new Error('Refusing cleanup of an unowned file fixture directory.');
      fs.rmSync(resolved, { recursive: true, force: true });
    },
  };
}
module.exports = { fixtureStore, scanner };
