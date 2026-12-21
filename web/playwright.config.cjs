const { defineConfig } = require('@playwright/test');

// Fail closed even when someone bypasses the disposable test launcher.
const database = process.env.TEST_DB_NAME;
if (process.env.NODE_ENV !== 'test' || !/^echo_class_phase1_[a-f0-9]{24}$/.test(database || '') || !process.env.TEST_DB_TOKEN || process.env.MONGODB_URI) {
  throw new Error('Run browser tests through npm run test:browser with the disposable database owner.');
}
process.env.PLAYWRIGHT_BROWSERS_PATH = '0';

module.exports = defineConfig({
  testDir: './tests/browser',
  timeout: 90000,
  expect: { timeout: 20000 },
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://127.0.0.1:5174', browserName: 'chromium', viewport: { width: 1440, height: 1000 }, screenshot: 'off', trace: 'off', video: 'off' },
  // Do not reuse a server that could be connected to ordinary application data.
  webServer: process.env.TEST_OWNED_WEB_SERVERS === process.env.TEST_DB_TOKEN ? [] : [
    { command: 'node ../backend/scripts/serve-fixture.cjs', url: 'http://127.0.0.1:5001/api/health', reuseExistingServer: false, timeout: 120000 },
    { command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5174 --strictPort --mode test', url: 'http://127.0.0.1:5174/login', reuseExistingServer: false, timeout: 120000 },
  ],
  metadata: { scope: 'Phases 1-8 synthetic fixtures; owned disposable database, private files and local SMTP only' },
});
