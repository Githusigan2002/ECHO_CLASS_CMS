import mongoose, { Schema } from 'mongoose';

const academicResources = ['faculties', 'departments', 'programmes', 'batches', 'classes', 'subjects', 'timetables', 'attendance', 'teaching_policy', 'teaching_allocation', 'teaching_session', 'session_attendance', 'assignments', 'practicals', 'resources', 'grades', 'assignment-submissions', 'practical-submissions', 'feedback', 'feedback_period', 'announcements', 'notifications'];
const academicActions = [...academicResources.flatMap(resource => ['created', 'updated', 'deleted', 'enabled', 'revoked', 'held', 'cancelled', 'saved', 'corrected'].map(action => `${resource}.${action}`)), 'case.read', 'case.listed', 'case.escalated', 'file.read', 'file.intent_created', 'file.scanned', 'file.cancelled', 'file.downloaded', 'file.cleanup_claimed', 'file.cleaned'];
const schema = new Schema({
  actorKind: { type: String, enum: ['user', 'migration'], default: 'user' },
  actorUserId: { type: Schema.Types.ObjectId, required: function (this: { actorKind?: string }): boolean { return this.actorKind !== 'migration'; }, default: null },
  scope: { type: String, enum: ['platform', 'tenant', 'sensitive'], required: true },
  universityId: { type: Schema.Types.ObjectId, default: null },
  action: { type: String, enum: [...academicActions, 'account.created', 'account.updated', 'account.deactivated', 'account.reactivated', 'university.created', 'university.updated', 'university.deleted', 'maintenance.updated', 'case_handler.granted', 'case_handler.revoked', 'case.created', 'case.updated', 'session.revoked', 'password.changed', 'password.reset', '2fa.enabled', '2fa.disabled', '2fa.recovery_regenerated', 'migration.applied', 'migration.rolled_back'], required: true },
  resourceType: { type: String, enum: [...academicResources, 'user', 'student', 'lecturer', 'university', 'system_config', 'case_handler_grant', 'harassment_report', 'migration', 'private_file'], required: true },
  resourceId: { type: Schema.Types.ObjectId, required: true },
  outcome: { type: String, enum: ['success'], default: 'success' },
  occurredAt: { type: Date, default: Date.now, immutable: true },
}, { strict: 'throw', autoIndex: false, autoCreate: false, versionKey: false });
schema.index({ scope: 1, universityId: 1, occurredAt: -1 });
schema.pre('save', function () { if (!this.isNew) throw new Error('Audit events are append-only.'); });
for (const operation of ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace', 'deleteOne', 'deleteMany', 'findOneAndDelete'] as const) schema.pre(operation, function () { throw new Error('Audit events are append-only.'); });
export default mongoose.model('AuditEvent', schema);
