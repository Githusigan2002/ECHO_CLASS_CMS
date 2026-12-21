const { randomBytes } = require('node:crypto');
const { spawn } = require('node:child_process');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { mkdirSync } = require('node:fs');
const { createServer } = require('node:net');

async function requireFreePort(port) {
  await new Promise((resolvePort, reject) => {
    const probe = createServer();
    probe.once('error', () => reject(new Error(`Fixture port ${port} is already occupied; refusing server reuse.`)));
    probe.listen(port, '127.0.0.1', () => probe.close(resolvePort));
  });
}
async function stopOwnedServer(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise(resolveExit => child.once('exit', resolveExit));
  child.kill();
  await exited;
}

async function run() {
  // Resolve paths independently of the terminal's current directory.
  process.chdir(resolve(__dirname, '..'));
  // Keep runtime files in this workspace. On this Windows environment the
  // shared OS temporary directory can disappear between helper processes.
  const runtimeTemp = resolve('node_modules/.cache/phase1-runtime');
  mkdirSync(runtimeTemp, { recursive: true });
  process.env.TEMP = runtimeTemp;
  process.env.TMP = runtimeTemp;
  process.env.TMPDIR = runtimeTemp;
  // Do not load the application's .env or accept an external database target.
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  const database = `echo_class_phase1_${randomBytes(12).toString('hex')}`;
  const token = randomBytes(32).toString('hex');
  const replSet = await MongoMemoryReplSet.create({ binary: { downloadDir: resolve('node_modules/.cache/mongodb-binaries') }, replSet: { count: 1, storageEngine: 'wiredTiger' } });
  const mongoose = (await import('mongoose')).default;
  const guard = await import(pathToFileURL(resolve('dist/testing/disposableDatabase.js')));
  const env = { ...process.env, NODE_ENV: 'test', MONGODB_URI: '', TEST_MONGODB_URI: replSet.getUri(database), TEST_DB_NAME: database, TEST_DB_TOKEN: token, JWT_SECRET: randomBytes(32).toString('hex'), EXPOSE_RESET_OTP: 'false', CORS_ORIGIN: 'http://127.0.0.1:5174', VITE_API_URL: 'http://127.0.0.1:5001/api', PLAYWRIGHT_BROWSERS_PATH: '0' };
  // The fixture server/test suite provisions its own local inbox. Never inherit
  // real SMTP hosts, passwords or sender settings from the invoking terminal.
  for (const key of Object.keys(env)) if (key.startsWith('SMTP_')) delete env[key];
  env.TEST_PHASE4_BACKUP_REHEARSAL = process.argv.includes('--backup-rehearsal') ? '1' : '0';
  const target = guard.disposableTarget(env);
  const servers = [];
  let fileStore;
  try {
    await mongoose.connect(target.uri, { dbName: target.database, autoCreate: false, autoIndex: false });
    await guard.claimEmptyDisposableDatabase(mongoose.connection, target);
    await mongoose.disconnect();
    if (process.argv.includes('--phase7') || process.argv.includes('--phase5') || process.argv.includes('--phase6') || process.argv.includes('--browser')) {
      fileStore = require('./phase5-fixture-store.cjs').fixtureStore(target);
      Object.assign(env, fileStore.env);
    }
    const postman = process.argv.includes('--postman');
    const browser = process.argv.includes('--browser');
    if (browser || postman) {
      await requireFreePort(5001);
      if (browser) await requireFreePort(5174);
      // Own Node children directly. This avoids Windows shell/process-tree
      // shutdown stalls and never adopts or kills an unrelated server.
      env.TEST_OWNED_WEB_SERVERS = token;
      const start = (args, cwd) => {
        const child = spawn(process.execPath, args, { cwd, env, stdio: 'inherit', windowsHide: true });
        child.on('error', () => { child.fixtureFailed = true; });
        servers.push(child); return child;
      };
      start([resolve('scripts/serve-fixture.cjs')], process.cwd());
      if (browser) start([resolve('../web/node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', '5174', '--strictPort', '--mode', 'test'], resolve('../web'));
      const deadline = Date.now() + 120000;
      let ready = false;
      while (Date.now() < deadline) {
        if (servers.some(child => child.fixtureFailed || child.exitCode !== null || child.signalCode !== null)) throw new Error('An owned fixture server exited during startup.');
        try {
          const response = await fetch('http://127.0.0.1:5001/__fixture/inbox?recipient=probe@phase1.example.test', { headers: { 'X-Fixture-Owner': token }, signal: AbortSignal.timeout(2000) });
          if (response.ok && (!browser || (await fetch('http://127.0.0.1:5174/login', { signal: AbortSignal.timeout(2000) })).ok)) { ready = true; break; }
        } catch { /* Wait only for these newly spawned servers. */ }
        await new Promise(resolveDelay => setTimeout(resolveDelay, 250));
      }
      if (!ready) throw new Error('Owned fixture servers did not become ready.');
    }
    const args = browser ? [resolve('../web/node_modules/@playwright/test/cli.js'), 'test', ...(process.argv.includes('--phase8') ? ['phase8.spec.cjs'] : []), ...(process.argv.includes('--phase7') ? ['phase7.spec.cjs'] : []), ...(process.argv.includes('--phase6') ? ['phase6.spec.cjs'] : []), ...(process.argv.includes('--phase5') ? ['phase5.spec.cjs'] : []), ...(process.argv.includes('--phase4') ? ['phase4.spec.cjs'] : []), ...(process.argv.includes('--phase3') ? ['phase3.spec.cjs'] : [])] : ['--test', process.argv.includes('--phase7') ? 'tests/integration/phase7.test.cjs' : process.argv.includes('--phase6') ? 'tests/integration/phase6.test.cjs' : process.argv.includes('--phase5') ? 'tests/integration/phase5.test.cjs' : process.argv.includes('--phase4') ? 'tests/integration/phase4.test.cjs' : process.argv.includes('--phase3') ? 'tests/integration/phase3.test.cjs' : process.argv.includes('--phase2') ? 'tests/integration/phase2.test.cjs' : 'tests/integration/phase1.test.cjs'];
    const reportDirectory = resolve('../docs/postman-api', process.argv.includes('--expanded') ? 'expanded' : '.');
    const postmanArgs = [
      'collection', 'run', resolve(reportDirectory, 'echo-class.postman_collection.json'),
      '--no-report-events', '-r', 'cli,html,json,junit', '--reporter-omitAllHeadersAndBody',
      '--reporter-html-export', resolve(reportDirectory, 'postman-report.html'),
      '--reporter-json-export', resolve(reportDirectory, 'postman-report.json'),
      '--reporter-junit-export', resolve(reportDirectory, 'postman-report.xml'),
    ];
    const executable = postman ? (process.platform === 'win32' ? 'postman.exe' : 'postman') : process.execPath;
    const child = spawn(executable, postman ? postmanArgs : args, { cwd: browser ? resolve('../web') : process.cwd(), env, stdio: 'inherit', windowsHide: true });
    const stop = () => child.kill();
    process.once('SIGINT', stop); process.once('SIGTERM', stop);
    const code = await new Promise((resolveCode, reject) => { child.once('error', reject); child.once('exit', (status, signal) => resolveCode(signal ? 1 : status ?? 1)); });
    process.removeListener('SIGINT', stop); process.removeListener('SIGTERM', stop);
    process.exitCode = code;
  } finally {
    await Promise.all(servers.map(stopOwnedServer));
    // Even cleanup must demonstrate marker ownership. ReplSet.stop only stops
    // this runner's newly created server; it cannot reach a developer's mongod.
    try {
      if (mongoose.connection.readyState) await mongoose.disconnect();
      await mongoose.connect(target.uri, { dbName: target.database, autoCreate: false, autoIndex: false });
      await guard.dropDisposableDatabase(mongoose.connection, target);
    } finally { await mongoose.disconnect(); await replSet.stop(); fileStore?.drop(); }
  }
}
run().catch(error => { console.error('Isolated verification failed:', error.message); process.exitCode = 1; });
