import mongoose, { type ClientSession } from 'mongoose';
import { createHash } from 'node:crypto';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { AccessDenied, RequestError, resourcePermissions } from '../middleware/accessControl.js';
import { academicProfile, roleFilter } from '../middleware/resourceScope.js';
import { hasTeachingPair, teachingRows } from './teachingPolicy.js';
import User from '../models/User.js';
import Student from '../models/Student.js';
import Lecturer from '../models/Lecturer.js';
import University from '../models/University.js';
import AcademicClass from '../models/AcademicClass.js';
import Announcement from '../models/Announcement.js';
import Notification from '../models/Notification.js';
import CommunicationEvent from '../models/CommunicationEvent.js';
import Assignment from '../models/Assignment.js';
import PracticalExercise from '../models/PracticalExercise.js';
import LearningResource from '../models/LearningResource.js';
import Grade from '../models/Grade.js';
import AssignmentSubmission from '../models/AssignmentSubmission.js';
import PracticalSubmission from '../models/PracticalSubmission.js';
import HarassmentReport from '../models/HarassmentReport.js';
import TeachingSession from '../models/TeachingSession.js';
import { validId } from './fileAuthorization.js';

export const stableCommunicationId = (key: string) => new mongoose.Types.ObjectId(createHash('sha256').update(key).digest('hex').slice(0, 24));
export async function announcementScope(req: AuthenticatedRequest) {
  const user = req.user!, now = new Date();
  if (user.role === 'super_admin') return { universityId: null };
  const audience: Record<string, unknown>[] = [{ targetClassId: null }];
  if (user.role === 'student') {
    const student = await academicProfile(req);
    if (student.classId) audience.push({ universityId: user.universityId, targetClassId: student.classId });
  } else if (user.role === 'lecturer') {
    const lecturer = await academicProfile(req), rows = await teachingRows(req, { lecturerId: lecturer._id });
    audience.push({ universityId: user.universityId, targetClassId: { $in: rows.map(row => row.classId) } });
  } else audience.push({ universityId: user.universityId });
  return { $or: [
    { universityId: user.universityId, createdByUserId: user.id },
    { $and: [
      { $or: [{ universityId: user.universityId }, { universityId: null, targetClassId: null }] },
      { targetRoles: { $in: ['all', user.role] }, publishedAt: { $lte: now }, $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
      { $or: audience },
    ] },
  ] };
}
export async function prepareAnnouncement(req: AuthenticatedRequest, body: Record<string, any>, existing: any, session: ClientSession) {
  const combined = { ...existing, ...body }, user = req.user!;
  for (const [key, maximum] of [['title', 300], ['message', 10000]] as const) {
    if (typeof combined[key] !== 'string' || !combined[key].trim() || combined[key].length > maximum) throw new RequestError(400, `Provide ${key} with at most ${maximum} characters.`);
    body[key] = combined[key].trim();
  }
  const roles = combined.targetRoles;
  if (!Array.isArray(roles) || !roles.length || roles.some(role => !['all', 'super_admin', 'university_admin', 'lecturer', 'student'].includes(role)) || new Set(roles).size !== roles.length || roles.includes('all') && roles.length !== 1) throw new RequestError(400, 'Choose a valid, nonempty audience. Use All on its own.');
  if (user.role !== 'super_admin' && roles.includes('super_admin')) throw new AccessDenied();
  const publishedAt = combined.publishedAt ? new Date(combined.publishedAt) : new Date();
  const expiresAt = combined.expiresAt ? new Date(combined.expiresAt) : null;
  if (Number.isNaN(publishedAt.getTime()) || expiresAt && (Number.isNaN(expiresAt.getTime()) || expiresAt <= publishedAt)) throw new RequestError(400, 'Expiry must follow a valid publication date.');
  body.publishedAt = publishedAt; body.expiresAt = expiresAt;
  if (user.role === 'super_admin' && combined.targetClassId) throw new AccessDenied();
  if (combined.targetClassId && !await AcademicClass.findOne({ _id: validId(combined.targetClassId), universityId: user.universityId }, null, { session }).select('_id').lean()) throw new AccessDenied();
  if (user.role === 'lecturer') {
    const lecturer = await Lecturer.findOne({ userId: user.id, universityId: user.universityId }, null, { session }).lean();
    if (!lecturer || !combined.targetClassId || roles.some(role => role !== 'student') || !await hasTeachingPair(req, { lecturerId: lecturer._id, classId: combined.targetClassId })) throw new AccessDenied('Lecturer notices target students in an assigned class.');
  }
  // Retain the existing creator-only moderation policy for every tenant author.
  if (existing && String(existing.createdByUserId) !== user.id) throw new AccessDenied('Only the notice creator can change its audience or content.');
}

export async function queueCommunication(req: AuthenticatedRequest, resource: string, item: any, previous: any, session: ClientSession, kind?: string, recipientIds?: unknown[]) {
  let eventKind = kind, recipients = recipientIds;
  if (!eventKind) {
    if (resource === 'announcements' && !previous) eventKind = 'notice';
    if (['assignments', 'practicals'].includes(resource) && item.status === 'published' && previous?.status !== 'published') eventKind = 'published';
    if (resource === 'resources' && item.isPublished && !previous?.isPublished) eventKind = 'published';
  }
  if (!eventKind) return;
  if (!recipients) {
    if (resource === 'announcements') {
      const scope: Record<string, unknown> = { status: 'active' };
      if (item.universityId) scope.universityId = item.universityId;
      if (!item.targetRoles.includes('all')) scope.role = { $in: item.targetRoles };
      if (item.targetClassId) {
        const students = await Student.find({ universityId: item.universityId, classId: item.targetClassId, status: 'active' }, null, { session }).select('userId').lean();
        scope._id = { $in: students.map(row => row.userId) }; scope.role = 'student';
      }
      recipients = (await User.find(scope, null, { session }).select('_id').lean()).map(row => row._id);
    } else {
      recipients = (await Student.find({ universityId: item.universityId, classId: item.classId, status: 'active' }, null, { session }).select('userId').lean()).map(row => row.userId);
    }
  }
  const ids = [...new Set(recipients.map(String))].sort();
  // Bound each durable job; a large institution is split without losing recipients.
  for (let offset = 0; offset < ids.length; offset += 500) {
    const _id = stableCommunicationId(`${resource}:${item._id}:${eventKind}:${eventKind === 'notice' ? 0 : item.version || 0}:${offset / 500}`);
    await CommunicationEvent.updateOne({ _id }, { $setOnInsert: {
      universityId: item.universityId ?? null, resource, resourceId: item._id, kind: eventKind,
      recipients: ids.slice(offset, offset + 500), availableAt: resource === 'announcements' ? item.publishedAt : new Date(),
      expiresAt: resource === 'announcements' ? item.expiresAt ?? null : null, state: 'pending', retryAt: new Date(), attempts: 0,
    } }, { upsert: true, session });
  }
}

const deliveryText = (event: any) => event.kind === 'case-update'
  ? { title: 'Case update available', message: 'Open your private case to review a student-visible update.', type: 'general' }
  : event.kind === 'attendance-corrected' ? { title: 'Attendance corrected', message: 'Review your attendance record.', type: 'attendance' }
  : event.kind === 'released' ? { title: 'Result released', message: 'An authorized academic result is available to review.', type: 'grade' }
  : event.resource === 'announcements' ? { title: 'New announcement', message: 'An announcement is available for your audience.', type: 'announcement' }
  : { title: 'Teaching material published', message: 'New coursework or a learning resource is available.', type: event.resource === 'practicals' ? 'practical' : event.resource === 'assignments' ? 'assignment' : 'general' };

const publicationModels: Record<string, mongoose.Model<any>> = {
  assignments: Assignment, practicals: PracticalExercise, resources: LearningResource,
};
const resultModels: Record<string, mongoose.Model<any>> = { grades: Grade, 'assignment-submissions': AssignmentSubmission, 'practical-submissions': PracticalSubmission };

export async function deliverCommunications(limit = 25) {
  const now = new Date(), pending = await CommunicationEvent.find({ state: 'pending', retryAt: { $lte: now }, availableAt: { $lte: now } }).sort({ retryAt: 1, _id: 1 }).limit(limit).select('_id').lean();
  let delivered = 0, failed = 0;
  for (const row of pending) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const event = await CommunicationEvent.findOne({ _id: row._id, state: 'pending' }, null, { session }).lean();
        if (!event) return;
        let expired = Boolean(event.expiresAt && event.expiresAt <= now);
        let source: any;
        if (event.resource === 'announcements') {
          source = await Announcement.findById(event.resourceId, null, { session }).lean();
          expired = !source || Boolean(source.expiresAt && source.expiresAt <= now);
          if (source && source.publishedAt > now) { await CommunicationEvent.updateOne({ _id: row._id }, { $set: { availableAt: source.publishedAt } }, { session }); return; }
        } else if (event.kind === 'published' && Object.hasOwn(publicationModels, event.resource)) {
          source = await publicationModels[event.resource]!.findOne({ _id: event.resourceId, universityId: event.universityId }, null, { session }).lean();
          expired = !source || (event.resource === 'resources' ? !source.isPublished : !['published', 'closed'].includes(source.status));
        } else if (event.kind === 'released' && Object.hasOwn(resultModels, event.resource)) {
          source = await resultModels[event.resource]!.findOne({ _id: event.resourceId, universityId: event.universityId, status: event.resource === 'grades' ? 'published' : 'graded' }, null, { session }).lean();
          const student = source && await Student.findOne({ _id: source.studentId, universityId: event.universityId, status: 'active' }, null, { session }).select('userId').lean();
          expired = !student;
          if (student) event.recipients = event.recipients.filter(id => String(id) === String(student.userId));
        } else if (event.kind === 'case-update' && event.resource === 'harassment-reports') {
          source = await HarassmentReport.findOne({ _id: event.resourceId, universityId: event.universityId }, null, { session }).lean();
          expired = !source;
          if (source) event.recipients = event.recipients.filter(id => String(id) === String(source.reportedByUserId));
        } else if (event.kind === 'attendance-corrected' && event.resource === 'session-attendance') {
          source = await TeachingSession.findOne({ _id: event.resourceId, universityId: event.universityId, status: 'held' }, null, { session }).lean();
          expired = !source;
          if (source) {
            const students = await Student.find({ universityId: event.universityId, _id: { $in: source.roster.map((member: any) => member.studentId) }, status: 'active' }, null, { session }).select('userId').lean();
            event.recipients = event.recipients.filter(id => students.some(student => String(student.userId) === String(id)));
          }
        } else {
          expired = true;
        }
        if (!expired) {
          const activeTenants = await University.find({ status: 'active' }, null, { session }).select('_id').lean();
          let recipientIds = event.recipients;
          const classId = source?.targetClassId ?? (event.kind === 'published' ? source?.classId : null);
          if (classId) {
            const students = await Student.find({ universityId: source.universityId, classId, status: 'active', userId: { $in: recipientIds } }, null, { session }).select('userId').lean();
            recipientIds = students.map(student => student.userId);
          }
          const users = await User.find({ _id: { $in: recipientIds }, status: 'active', ...(source?.targetRoles && !source.targetRoles.includes('all') ? { role: { $in: source.targetRoles } } : classId || event.resource !== 'announcements' ? { role: 'student' } : {}), ...(event.universityId ? { universityId: event.universityId } : {}), $or: [{ universityId: { $in: activeTenants.map(tenant => tenant._id) } }, { role: 'super_admin', universityId: null }] }, null, { session }).select('_id universityId').lean();
          for (const user of users) await Notification.updateOne({ _id: stableCommunicationId(`${event._id}:${user._id}`) }, { $setOnInsert: { universityId: user.universityId ?? null, userId: user._id, ...deliveryText(event), relatedEntityId: event.resourceId, relatedResource: event.resource, eventId: event._id, isRead: false } }, { upsert: true, session });
        }
        await CommunicationEvent.updateOne({ _id: row._id, state: 'pending' }, { $set: { state: expired ? 'expired' : 'delivered', deliveredAt: now }, $inc: { attempts: 1 }, $unset: { lastFailure: 1 } }, { session });
      });
      delivered++;
    } catch {
      failed++;
      await CommunicationEvent.updateOne({ _id: row._id, state: 'pending' }, { $set: { retryAt: new Date(Date.now() + 30000), lastFailure: 'delivery_failed' }, $inc: { attempts: 1 } });
    } finally { await session.endSession(); }
  }
  return { delivered, failed };
}
export function startCommunicationDelivery() {
  let running = false;
  const run = async () => { if (running || mongoose.connection.readyState !== 1) return; running = true; try { await deliverCommunications(); } catch { console.error('[communications] Delivery unavailable; retained jobs will retry.'); } finally { running = false; } };
  const timer = setInterval(() => { void run(); }, 15000); timer.unref(); void run();
  return () => clearInterval(timer);
}

export async function notificationDestination(req: AuthenticatedRequest) {
  const notification = await Notification.findOne({ _id: validId(req.params.id), userId: req.user!.id, universityId: req.user!.universityId ?? null }).lean();
  if (!notification?.relatedResource || !notification.relatedEntityId) throw new AccessDenied('This notification has no available destination.');
  if (notification.relatedResource === 'session-attendance') {
    const student = req.user!.role === 'student' && await Student.findOne({ universityId: req.user!.universityId, userId: req.user!.id, status: 'active' }).select('_id').lean();
    if (!student || !await TeachingSession.exists({ _id: notification.relatedEntityId, universityId: req.user!.universityId, status: 'held', 'roster.studentId': student._id })) throw new AccessDenied('This attendance record is no longer available.');
    return { path: '/student/attendance' };
  }
  const resource = notification.relatedResource, names: Record<string, string> = { announcements: 'Announcement', assignments: 'Assignment', practicals: 'PracticalExercise', resources: 'LearningResource', grades: 'Grade', 'assignment-submissions': 'AssignmentSubmission', 'practical-submissions': 'PracticalSubmission', 'harassment-reports': 'HarassmentReport', attendance: 'Attendance' };
  if (!Object.hasOwn(names, resource)) throw new AccessDenied();
  if (!resourcePermissions[resource]?.read.includes(req.user!.role)) throw new AccessDenied();
  const scoped = Object.create(req) as AuthenticatedRequest; scoped.params = { resource };
  const model = mongoose.model(names[resource]);
  if (!await model.exists({ $and: [await roleFilter(scoped), { _id: notification.relatedEntityId }] })) throw new AccessDenied('This item is no longer available to your account.');
  const portal = req.user!.role === 'super_admin' ? 'super-admin' : req.user!.role === 'university_admin' ? 'admin' : req.user!.role;
  return { path: `/${portal}/${resource === 'harassment-reports' ? 'harassment' : resource}` };
}
