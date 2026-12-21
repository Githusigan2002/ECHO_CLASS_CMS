import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { RequestError } from '../middleware/accessControl.js';
export function onlyFields(input: Record<string, unknown>, allowed: string[]) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !allowed.includes(key))) throw new RequestError(400, 'Unsupported request field.');
}
export function boundedText(value: unknown, maximum: number, required = false): string {
  if (value === undefined && !required) return '';
  if (typeof value !== 'string' || value.length > maximum || required && !value.trim()) throw new RequestError(400, `Provide text of at most ${maximum} characters.`);
  return value.trim();
}
export function boundedPage(req: AuthenticatedRequest) {
  onlyFields(req.query, ['page', 'limit']);
  const page = Number(req.query.page ?? 1), limit = Number(req.query.limit ?? 20);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new RequestError(400, 'Use a positive page and a limit no greater than 100.');
  return { page, limit };
}
