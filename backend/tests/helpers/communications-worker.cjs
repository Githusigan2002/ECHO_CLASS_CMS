// A real child process running the ordinary delivery timer against an owned fixture.
// Never load .env or connect to the normal application's database here.
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const load = file => import(pathToFileURL(resolve(__dirname, '../../dist', file)));
let mongoose, stop;
async function close() {
  stop?.();
  await mongoose?.disconnect();
  process.exit(0);
}
async function main() {
  mongoose = (await import('mongoose')).default;
  const guard = await load('testing/disposableDatabase.js'), target = guard.disposableTarget();
  await mongoose.connect(target.uri, { dbName: target.database, autoCreate: false, autoIndex: false });
  await guard.requireDisposableMarker(mongoose.connection, target);
  stop = (await load('services/communications.js')).startCommunicationDelivery();
  process.on('message', message => { if (message === 'stop') void close(); });
  process.once('SIGTERM', () => { void close(); });
  process.once('SIGINT', () => { void close(); });
  process.send?.('ready');
}
main().catch(() => { process.send?.('failed'); process.exitCode = 1; void mongoose?.disconnect(); });
