import 'dotenv/config';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import mongoose from 'mongoose';
import { cleanupPrivateFiles } from './services/privateFileCleanup.js';
import { startCommunicationDelivery } from './services/communications.js';
import { startPushDelivery } from './services/push.js';

const PORT = Number(process.env.PORT || 5000);
if (!process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is not set.');
  process.exit(1);
}
const app = createApp();

const connectWithRetry = async (): Promise<void> => {
  if (await connectDB()) return;
  setTimeout(() => { void connectWithRetry(); }, 10_000);
};

const startServer = () => {
  // Open the API port immediately. A slow or temporarily unavailable remote
  // database must not make the health endpoint or development fallback vanish.
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`ECHO CLASS Authentication Server running on port ${PORT}`);
    console.log(`Health Check: http://localhost:${PORT}/api/health`);
    console.log(`Auth Base URL: http://localhost:${PORT}/api/auth`);
  });

  void connectWithRetry();
  startCommunicationDelivery();
  startPushDelivery();
  if (process.env.PRIVATE_FILES_CLEANUP_ENABLED === 'true') {
    let cleaning = false;
    setInterval(() => {
      if (cleaning || mongoose.connection.readyState !== 1) return;
      cleaning = true;
      void cleanupPrivateFiles(true).then(result => { if (result.failures) console.warn('Private file cleanup retained failed objects for retry.'); }).catch(() => console.warn('Private file cleanup unavailable; objects retained.')).finally(() => { cleaning = false; });
    }, 60 * 60 * 1000).unref();
  }
  return server;
};

startServer();
