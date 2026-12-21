const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

test('push activation requires every declared device and dispatch index', async t => {
  const { pushReady } = await import('../dist/services/push.js');
  const PushDevice = (await import('../dist/models/PushDevice.js')).default;
  const PushDispatch = (await import('../dist/models/PushDispatch.js')).default;
  const names = ['PUSH_PROVIDER', 'PUSH_DELIVERY_ENABLED', 'PUSH_PROJECT_ID', 'PUSH_TOKEN_KEY', 'PUSH_EXPO_ACCESS_TOKEN'];
  const previousEnv = Object.fromEntries(names.map(name => [name, process.env[name]]));
  const previousConnection = Object.fromEntries(['readyState', 'db'].map(name => [name, Object.getOwnPropertyDescriptor(mongoose.connection, name)]));
  t.after(() => {
    for (const name of names) {
      if (previousEnv[name] === undefined) delete process.env[name];
      else process.env[name] = previousEnv[name];
    }
    for (const name of ['readyState', 'db']) {
      if (previousConnection[name]) Object.defineProperty(mongoose.connection, name, previousConnection[name]);
      else delete mongoose.connection[name];
    }
  });

  Object.assign(process.env, {
    PUSH_PROVIDER: 'expo',
    PUSH_DELIVERY_ENABLED: 'true',
    PUSH_PROJECT_ID: '84b0bea9-c62c-4860-8764-ae88f4bced8a',
    PUSH_TOKEN_KEY: 'a'.repeat(64),
    PUSH_EXPO_ACCESS_TOKEN: 'disposable-test-token',
  });
  const indexes = new Map([
    [PushDevice.collection.name, ['_id_', 'push_device_unique', 'push_token_unique']],
    [PushDispatch.collection.name, ['_id_', 'push_retry_queue', 'push_receipt_queue']],
  ]);
  Object.defineProperty(mongoose.connection, 'readyState', { configurable: true, value: 1 });
  Object.defineProperty(mongoose.connection, 'db', {
    configurable: true,
    value: {
      listCollections: ({ name }) => ({ hasNext: async () => indexes.has(name) }),
      collection: name => ({ listIndexes: () => ({ toArray: async () => indexes.get(name).map(index => ({ name: index })) }) }),
    },
  });

  assert.equal(await pushReady(), false, 'missing active-user index must keep push unavailable');
  indexes.get(PushDevice.collection.name).push('push_active_user');
  assert.equal(await pushReady(), true, 'complete index set can pass readiness');
});
