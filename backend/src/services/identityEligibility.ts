import { USER_ROLES } from '../models/User.js';

// Legacy accounts with unknown roles or no tenant cannot obtain sessions or
// recover credentials. Keep their original identity fields for reviewed repair.
export function hasUsableIdentity(user: { role: string; universityId?: unknown }) {
  return (USER_ROLES as readonly string[]).includes(user.role)
    && (user.role === 'super_admin' ? user.universityId == null : Boolean(user.universityId));
}
