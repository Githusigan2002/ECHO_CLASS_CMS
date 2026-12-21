const assert = require('node:assert/strict');
const { test } = require('node:test');

test('UploadThing stores and removes bytes by opaque key and reuses identical uploads', async t => {
  const { uploadThingStore } = await import('../dist/services/uploadThingStore.js');
  const previousToken = process.env.UPLOADTHING_TOKEN;
  process.env.UPLOADTHING_TOKEN = Buffer.from(JSON.stringify({ appId: 'echo-demo', apiKey: 'sk_test_demo', regions: ['sea1'] })).toString('base64');
  t.after(() => {
    if (previousToken === undefined) delete process.env.UPLOADTHING_TOKEN;
    else process.env.UPLOADTHING_TOKEN = previousToken;
  });

  const key = 'a'.repeat(64);
  const customId = `echo-${key}`;
  const bytes = Buffer.from('sample submission');
  const downloadUrl = `https://echo-demo.ufs.sh/f/${customId}`;
  let stored;
  let uploads = 0;
  const requests = t.mock.method(globalThis, 'fetch', async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (request.url === downloadUrl) {
      return stored ? new Response(stored) : new Response(null, { status: 404 });
    }
    if (request.method === 'PUT') {
      assert.equal(url.searchParams.get('x-ut-custom-id'), customId);
      assert.equal(url.searchParams.get('x-ut-file-name'), customId);
      assert.equal(url.searchParams.get('x-ut-content-disposition'), 'attachment');
      const form = await request.formData();
      stored = Buffer.from(await form.get('file').arrayBuffer());
      uploads++;
      return Response.json({ ufsUrl: downloadUrl });
    }
    assert.equal(url.pathname, '/v6/deleteFiles');
    assert.deepEqual(await request.json(), { customIds: [customId] });
    stored = undefined;
    return Response.json({ success: true, deletedCount: 1 });
  });

  const store = uploadThingStore(1024);
  await store.put(key, bytes);
  await store.put(key, bytes);
  assert.equal(uploads, 1);
  assert.deepEqual(await store.read(key), bytes);
  await assert.rejects(store.put(key, Buffer.from('different content')), { status: 409 });
  await store.remove(key);
  await assert.rejects(store.read(key), { status: 503 });
  assert.ok(requests.mock.callCount() > 0);
});
