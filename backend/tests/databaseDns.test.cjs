const { test } = require('node:test');
const assert = require('node:assert/strict');
const dns = require('node:dns');

test('ordinary database startup leaves system DNS untouched unless explicitly configured', async t => {
  const { configureMongoDns } = await import('../dist/config/db.js');
  const calls = [];
  t.mock.method(dns, 'setServers', servers => calls.push(servers));
  assert.equal(configureMongoDns(''), 0);
  assert.equal(configureMongoDns('  '), 0);
  assert.deepEqual(calls, []);
  assert.equal(configureMongoDns('1.1.1.1, 2606:4700:4700::1111'), 2);
  assert.deepEqual(calls, [['1.1.1.1', '2606:4700:4700::1111']]);
});

test('invalid or partially valid DNS configuration cannot change the process resolver', async t => {
  const { configureMongoDns } = await import('../dist/config/db.js');
  const calls = [];
  t.mock.method(dns, 'setServers', servers => calls.push(servers));
  for (const input of ['1.1.1.1,', 'https://dns.example.test', '1.1.1.1,not-an-IP', '1.1.1.1:53']) {
    assert.throws(() => configureMongoDns(input), /DNS server IP addresses/);
  }
  assert.deepEqual(calls, []);
});
