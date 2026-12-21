const { test } = require('node:test');
const assert = require('node:assert/strict');
const dns = require('node:dns');
const { targetUri, databaseToolsUri } = require('../scripts/phase4-connection.cjs');

test('Phase 4 target repair preserves cluster, encoded credentials and connection options', () => {
  const input = 'mongodb+srv://example:p%40ss@cluster.example.test/?retryWrites=true&w=majority';
  const repaired = targetUri(input), before = new URL(input), after = new URL(repaired);
  assert.equal(after.pathname, '/EchoClassDB');
  for (const key of ['protocol', 'username', 'password', 'host', 'search']) assert.equal(after[key], before[key]);
  assert.equal(targetUri(repaired), repaired);
  assert.throws(() => targetUri('mongodb://127.0.0.1/anotherDatabase'), /Unexpected explicit database target/);
  assert.throws(() => targetUri('https://example.test/'), /Unsupported/);
});

test('backup tools receive equivalent TLS seeds and SRV authentication options without changing application URI', async t => {
  t.mock.method(dns.promises, 'resolveSrv', async () => [{ name: 'shard0.example.test', port: 27017 }, { name: 'shard1.example.test', port: 27017 }]);
  t.mock.method(dns.promises, 'resolveTxt', async () => [['authSource=admin&replicaSet=atlas-example']]);
  const input = 'mongodb+srv://example:p%40ss@cluster.example.test/EchoClassDB?retryWrites=true';
  const output = await databaseToolsUri(input);
  assert.ok(output.startsWith('mongodb://example:p%40ss@shard0.example.test:27017,shard1.example.test:27017/EchoClassDB?'));
  const query = new URLSearchParams(output.slice(output.indexOf('?') + 1));
  assert.equal(query.get('tls'), 'true'); assert.equal(query.get('authSource'), 'admin');
  assert.equal(query.get('replicaSet'), 'atlas-example'); assert.equal(query.get('retryWrites'), 'true');
  assert.equal(await databaseToolsUri('mongodb://127.0.0.1:27017/disposable'), 'mongodb://127.0.0.1:27017/disposable');
});

test('backup refuses SRV hosts outside the cluster parent domain', async t => {
  t.mock.method(dns.promises, 'resolveSrv', async () => [{ name: 'foreign.invalid', port: 27017 }]);
  await assert.rejects(databaseToolsUri('mongodb+srv://cluster.example.test/EchoClassDB'), /Unexpected MongoDB SRV records/);
});
