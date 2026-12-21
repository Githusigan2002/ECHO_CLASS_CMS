const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function service(list) {
  const source = readFileSync(join(__dirname, '../src/services/platformService.ts'), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
  const exports = {};
  vm.runInNewContext(outputText, { exports, require: () => ({ resourceService: { list } }) });
  return exports;
}

test('loads every API page rather than truncating the institution directory at 100', async () => {
  const calls = [];
  const { allPlatformRecords } = service(async (resource, page, limit) => {
    calls.push([resource, page, limit]);
    return { data: [{ _id: `page-${page}` }], pagination: { pages: 3 } };
  });
  const records = await allPlatformRecords('universities');
  assert.equal(records.map(r => r._id).join(','), 'page-1,page-2,page-3');
  assert.deepEqual(calls, [['universities', 1, 100], ['universities', 2, 100], ['universities', 3, 100]]);
});

test('an empty database produces no fabricated records', async () => {
  const { allPlatformRecords } = service(async () => ({ data: [], pagination: { pages: 0 } }));
  assert.equal((await allPlatformRecords('universities')).length, 0);
});

test('a failed later page rejects instead of reporting incomplete totals', async () => {
  const failure = new Error('Database unavailable');
  const { allPlatformRecords } = service(async (_resource, page) => {
    if (page === 2) throw failure;
    return { data: [{ _id: 'first-page' }], pagination: { pages: 2 } };
  });
  await assert.rejects(allPlatformRecords('universities'), failure);
});
