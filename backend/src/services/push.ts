import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import PushDevice from '../models/PushDevice.js';
import PushDispatch from '../models/PushDispatch.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import University from '../models/University.js';

const endpoint = 'https://exp.host/--/api/v2/push';
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const key = () => {
  const value = process.env.PUSH_TOKEN_KEY || '';
  return /^[a-f\d]{64}$/i.test(value) ? Buffer.from(value, 'hex') : null;
};
export function pushConfigured() {
  return process.env.PUSH_PROVIDER === 'expo' && process.env.PUSH_DELIVERY_ENABLED === 'true'
    && !!key() && /^[a-f\d-]{36}$/i.test(process.env.PUSH_PROJECT_ID || '')
    && !!process.env.PUSH_EXPO_ACCESS_TOKEN?.trim();
}
export async function pushReady() {
  if (!pushConfigured() || mongoose.connection.readyState !== 1 || !mongoose.connection.db) return false;
  try {
    const db = mongoose.connection.db;
    for (const [name, required] of [[PushDevice.collection.name, ['push_device_unique', 'push_token_unique', 'push_active_user']], [PushDispatch.collection.name, ['push_retry_queue', 'push_receipt_queue']]] as const) {
      if (!await db.listCollections({ name }).hasNext()) return false;
      const indexes = await db.collection(name).listIndexes().toArray();
      if (!required.every(index => indexes.some(row => row.name === index))) return false;
    }
    return true;
  } catch { return false; }
}
export function sealToken(token: string) {
  const secret = key(); if (!secret) throw new Error('Push token key unavailable.');
  const iv = randomBytes(12); const cipher = createCipheriv('aes-256-gcm', secret, iv);
  const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map(part => part.toString('base64url')).join('.');
}
function openToken(ciphertext: string) {
  const secret = key(); if (!secret) throw new Error('Push token key unavailable.');
  const [iv, tag, body] = ciphertext.split('.').map(part => Buffer.from(part, 'base64url'));
  if (!iv || !tag || !body) throw new Error('Push token is invalid.');
  const decipher = createDecipheriv('aes-256-gcm', secret, iv); decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
}
export const tokenHash = hash;
async function validAccount(device: any) {
  const user = await User.findById(device.userId).select('status role universityId +sessionVersion').lean();
  return !!user && user.status === 'active' && ['student', 'lecturer'].includes(user.role)
    && String(user.universityId) === String(device.universityId)
    && (user.sessionVersion ?? 0) === device.sessionVersion
    && !!await University.exists({ _id: device.universityId, status: 'active' });
}
function retryDelay(attempts: number) { return Math.min(60 * 60_000, 30_000 * 2 ** Math.min(attempts, 7)); }
async function retry(dispatch: any, error: 'transport' | 'provider') {
  if (dispatch.attempts >= 5) await PushDispatch.updateOne({ _id: dispatch._id }, { $set: { state: 'failed', lastError: error } });
  else await PushDispatch.updateOne({ _id: dispatch._id }, { $set: { state: 'pending', retryAt: new Date(Date.now() + retryDelay(dispatch.attempts)), lastError: error }, $unset: { leaseUntil: 1 } });
}
async function post(path: string, body: unknown) {
  const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(`${endpoint}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${process.env.PUSH_EXPO_ACCESS_TOKEN}` }, body: JSON.stringify(body), signal: controller.signal });
    if (!response.ok) throw new Error('Push provider unavailable.');
    return await response.json() as any;
  } finally { clearTimeout(timer); }
}
async function seed() {
  const devices = await PushDevice.find({ enabled: true }).limit(100).lean();
  for (const device of devices) {
    if (!await validAccount(device)) { await PushDevice.deleteOne({ _id: device._id }); continue; }
    const notifications = await Notification.find({ userId: device.userId, universityId: device.universityId, isRead: false, createdAt: { $gte: device.registeredAt } }).select('_id').sort({ createdAt: -1 }).limit(50).lean();
    for (const notification of notifications) {
      const id = new mongoose.Types.ObjectId(hash(`${notification._id}:${device._id}`).slice(0, 24));
      await PushDispatch.updateOne({ _id: id }, { $setOnInsert: { notificationId: notification._id, deviceId: device._id, userId: device.userId, universityId: device.universityId, state: 'pending', retryAt: new Date() } }, { upsert: true });
    }
  }
}
async function sendOne() {
  const now = new Date();
  const dispatch = await PushDispatch.findOneAndUpdate({ $or: [{ state: 'pending', retryAt: { $lte: now } }, { state: 'sending', leaseUntil: { $lt: now } }] }, { $set: { state: 'sending', leaseUntil: new Date(Date.now() + 30_000) }, $inc: { attempts: 1 } }, { sort: { retryAt: 1 }, returnDocument: 'after' });
  if (!dispatch) return;
  const device = await PushDevice.findById(dispatch.deviceId).select('+tokenCipher');
  const notification = await Notification.findOne({ _id: dispatch.notificationId, userId: dispatch.userId, universityId: dispatch.universityId, isRead: false });
  if (!device || !device.enabled || !notification || !await validAccount(device)) {
    await PushDispatch.updateOne({ _id: dispatch._id }, { $set: { state: 'dropped', lastError: 'revoked' } });
    if (device && !await validAccount(device)) await PushDevice.deleteOne({ _id: device._id });
    return;
  }
  try {
    const result = await post('send', { to: openToken(device.tokenCipher), title: 'ECHO CLASS', body: 'You have a new update. Open your inbox to view it.', data: { source: 'echo-class', screen: 'inbox' }, sound: null, channelId: 'updates' });
    const ticket = Array.isArray(result.data) ? result.data[0] : result.data;
    if (ticket?.status === 'ok' && typeof ticket.id === 'string') await PushDispatch.updateOne({ _id: dispatch._id }, { $set: { state: 'ticket', ticketId: ticket.id, sentAt: new Date() }, $unset: { leaseUntil: 1 } });
    else if (ticket?.details?.error === 'DeviceNotRegistered') { await PushDevice.deleteOne({ _id: device._id }); await PushDispatch.updateOne({ _id: dispatch._id }, { $set: { state: 'dropped', lastError: 'unregistered' } }); }
    else await retry(dispatch, 'provider');
  } catch { await retry(dispatch, 'transport'); }
}
async function receipts() {
  const rows = await PushDispatch.find({ state: 'ticket', sentAt: { $lte: new Date(Date.now() - 60_000) } }).sort({ sentAt: 1 }).limit(100);
  if (!rows.length) return;
  try {
    const response = await post('getReceipts', { ids: rows.map(row => row.ticketId) });
    for (const row of rows) {
      const receipt = response.data?.[row.ticketId || ''];
      if (receipt?.status === 'ok') await PushDispatch.updateOne({ _id: row._id }, { $set: { state: 'delivered', receiptAt: new Date() } });
      else if (receipt?.details?.error === 'DeviceNotRegistered') { await PushDevice.deleteOne({ _id: row.deviceId }); await PushDispatch.updateOne({ _id: row._id }, { $set: { state: 'dropped', lastError: 'unregistered', receiptAt: new Date() } }); }
      else if (receipt?.status === 'error') await retry(row, 'provider');
      else if (row.sentAt && Date.now() - row.sentAt.getTime() > 24 * 60 * 60_000) await PushDispatch.updateOne({ _id: row._id }, { $set: { state: 'failed', lastError: 'expired' } });
    }
  } catch { /* Keep tickets for the next receipt poll. */ }
}
export function startPushDelivery() {
  if (!pushConfigured()) return;
  let busy = false;
  setInterval(() => { if (busy) return; busy = true; void (async () => {
    if (!await pushReady()) return;
    await seed(); for (let i = 0; i < 20; i++) await sendOne(); await receipts();
  })().catch(() => { /* Retry on the next tick without exposing recipient data. */ }).finally(() => { busy = false; }); }, 15_000).unref();
}
