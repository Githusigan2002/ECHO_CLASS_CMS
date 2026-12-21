const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

(async () => {
  const backend = resolve(__dirname, '..');
  const load = file => import(pathToFileURL(resolve(backend, 'dist', file)));
  const mongoose = (await import('mongoose')).default;
  const guard = await load('testing/disposableDatabase.js');
  const target = guard.disposableTarget();
  await mongoose.connect(target.uri, { dbName: target.database, autoCreate: false, autoIndex: false });
  await guard.requireDisposableMarker(mongoose.connection, target);
  await (await load('testing/phase1Fixtures.js')).seedPhase1Fixtures();
  await (await load('testing/phase3Fixtures.js')).seedPhase3Fixtures();
  await (await load('testing/phase5Fixtures.js')).seedPhase5Fixtures();
  const inbox = await require('../tests/helpers/smtpInbox.cjs').smtpInbox();
  Object.assign(process.env, { SMTP_HOST: '127.0.0.1', SMTP_PORT: String(inbox.port), SMTP_FROM: 'recovery@example.test', SMTP_ALLOW_INSECURE_TEST: 'true' });
  const app = (await load('app.js')).createApp();
  app.post('/__fixture/phase7-cohort', async (req, res) => {
    if (req.headers['x-fixture-owner'] !== target.token) { res.status(403).json({ success: false }); return; }
    await guard.requireDisposableMarker(mongoose.connection, target);
    await (await load('testing/phase7Fixtures.js')).seedPhase7Cohort();
    res.json({ success: true });
  });
  app.post('/__fixture/communications-delivery', async (req, res) => {
    if (req.headers['x-fixture-owner'] !== target.token) { res.status(403).json({ success: false }); return; }
    await guard.requireDisposableMarker(mongoose.connection, target);
    res.json(await (await load('services/communications.js')).deliverCommunications());
  });
  let academicClock = null;
  app.locals.academicNow = () => academicClock ?? Date.now();
  app.post('/__fixture/academic-clock', async (req, res) => {
    if (req.headers['x-fixture-owner'] !== target.token) { res.status(403).json({ success: false }); return; }
    await guard.requireDisposableMarker(mongoose.connection, target);
    if (typeof req.body.now !== 'string' || !Number.isFinite(Date.parse(req.body.now))) { res.status(400).json({ success: false }); return; }
    academicClock = Date.parse(req.body.now);
    res.json({ now: new Date(academicClock).toISOString() });
  });
  // This owner-authenticated endpoint exists ONLY in the guarded synthetic fixture
  // server. It is never mounted by the ordinary application's createApp/index.
  app.get('/__fixture/inbox', (req, res) => {
    if (req.headers['x-fixture-owner'] !== target.token) { res.status(403).json({ success: false }); return; }
    const recipient = String(req.query.recipient || '');
    if (!recipient.endsWith('@phase1.example.test')) { res.status(400).json({ success: false }); return; }
    const message = inbox.messages.findLast(mail => mail.recipient === recipient);
    res.set('Cache-Control', 'no-store').json({ code: message?.text.match(/verification code is (\d{6})/)?.[1] || null });
  });
  const server = app.listen(5001, '127.0.0.1');
  const close = () => server.close(() => { void inbox.close().then(() => mongoose.disconnect()).then(() => process.exit(0)); });
  process.once('SIGINT', close); process.once('SIGTERM', close);
})().catch(error => { console.error('Disposable fixture API failed:', error.message); process.exit(1); });
