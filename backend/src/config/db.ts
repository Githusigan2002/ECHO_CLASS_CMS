import mongoose from 'mongoose';
import dns from 'node:dns';
import { isIP } from 'node:net';

// Opt-in process-local SRV/TXT resolver for networks with unreliable DNS.
export function configureMongoDns(raw = process.env.MONGODB_DNS_SERVERS): number {
  if (!raw?.trim()) return 0;
  const servers = raw.split(',').map(value => value.trim());
  if (servers.some(value => !isIP(value))) throw new Error('MONGODB_DNS_SERVERS must contain comma-separated DNS server IP addresses.');
  dns.setServers(servers);
  return servers.length;
}

export const connectDB = async (): Promise<boolean> => {
  try {
    configureMongoDns();
    const connStr = process.env.MONGODB_URI || 'mongodb://localhost:27017/echoclass';
    console.log('Connecting to the configured MongoDB target.');

    await mongoose.connect(connStr, {
      serverSelectionTimeoutMS: 5000,
      // Index/collection changes are deployed explicitly after data preflight.
      autoIndex: false,
      autoCreate: false,
    });

    console.log('MongoDB connected.');
    return true;
  } catch {
    console.warn('MongoDB is temporarily unavailable; connection details are omitted.');
    console.warn(`Server running in fallback mode (or pending active DB instance connection).`);
    return false;
  }
};
