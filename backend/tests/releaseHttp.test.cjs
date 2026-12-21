const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const load = file => import(pathToFileURL(path.resolve(__dirname, '../dist', file)));

test('production browser origins fail closed and proxy trust is explicit', async () => {
  const { httpConfiguration } = await load('config/http.js');
  for (const origin of ['', 'http://portal.example.test', 'https://portal.example.test/path', 'https://portal.example.test/', '*']) {
    assert.throws(() => httpConfiguration({ NODE_ENV: 'production', CORS_ORIGIN: origin }));
  }
  const config = httpConfiguration({ NODE_ENV: 'production', CORS_ORIGIN: 'https://portal.example.test' });
  assert.deepEqual(config.origins, ['https://portal.example.test']);
  assert.equal(config.trustLoopbackProxy, false);
  assert.equal(httpConfiguration({ TRUST_PROXY_LOOPBACK: 'true' }).trustLoopbackProxy, true);
  assert.throws(() => httpConfiguration({ TRUST_PROXY_LOOPBACK: '1' }));
});

test('release HTTP distinguishes readiness from liveness and prevents response caching', async () => {
  const { createApp } = await load('app.js');
  let ready = false;
  const server = createApp(() => ready).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const health = await fetch(`${base}/api/health`);
    assert.equal(health.status, 200);
    assert.equal(health.headers.get('cache-control'), 'no-store');
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(health.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(health.headers.get('x-powered-by'), null);
    assert.equal((await fetch(`${base}/api/ready`)).status, 503);
    const denied = await fetch(`${base}/api/auth/me`); assert.equal(denied.status, 503);
    ready = true;
    const result = await fetch(`${base}/api/ready`);
    assert.equal(result.status, 200); assert.deepEqual(await result.json(), { ready: true, database: 'connected' });
    const foreign = await fetch(`${base}/api/ready`, { headers: { Origin: 'https://foreign.example.test' } });
    assert.equal(foreign.headers.get('access-control-allow-origin'), null);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
