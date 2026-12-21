import mongoose from 'mongoose';
import { RequestError } from '../middleware/accessControl.js';

export type ListQuery = { page: number; limit: number; search: string; sort: string; order: 1 | -1; filters: Record<string, unknown> };
export function parseListQuery(query: Record<string, unknown>, allowed: string[], extra: string[] = []): ListQuery {
  const reserved = ['page', 'limit', 'search', 'sort', 'order', ...extra];
  for (const [key, value] of Object.entries(query)) {
    if (![...reserved, ...allowed].includes(key) || typeof value !== 'string') throw new RequestError(400, 'Unsupported query field or non-scalar value.');
  }
  const integer = (key: string, fallback: number, max: number) => {
    const value = query[key];
    if (value === undefined) return fallback;
    if (!/^\d+$/.test(String(value)) || Number(value) < 1 || Number(value) > max) throw new RequestError(400, `${key} must be an integer between 1 and ${max}.`);
    return Number(value);
  };
  const search = String(query.search || '').trim();
  if (search.length > 100) throw new RequestError(400, 'Search must contain at most 100 characters.');
  const sort = String(query.sort || 'createdAt');
  if (!['createdAt', '_id', ...allowed].includes(sort)) throw new RequestError(400, 'Unsupported sort field.');
  if (query.order && !['asc', 'desc'].includes(String(query.order))) throw new RequestError(400, 'Sort order must be asc or desc.');
  const filters: Record<string, unknown> = {};
  for (const field of allowed) {
    if (query[field] === undefined || query[field] === '') continue;
    const value = String(query[field]);
    if (field.endsWith('Id') && !['studentId', 'lecturerId'].includes(field)) {
      if (!mongoose.isValidObjectId(value)) throw new RequestError(400, `${field} must be a valid record ID.`);
    }
    if (['isRead', 'isPublished', 'isAnonymous'].includes(field)) {
      if (!['true', 'false'].includes(value)) throw new RequestError(400, `${field} must be true or false.`);
      filters[field] = value === 'true';
    } else filters[field] = value;
  }
  return { page: integer('page', 1, 100000), limit: integer('limit', 50, 100), search, sort, order: query.order === 'asc' ? 1 : -1, filters };
}
export const literalSearch = (search: string) => new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
export const pagination = (query: ListQuery, total: number) => ({ page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) });
export const stableSort = (query: ListQuery) => ({ [query.sort]: query.order, ...(query.sort === '_id' ? {} : { _id: query.order }) });
export function textSearch(model: any, search: string): Record<string, unknown> {
  if (!search) return {};
  const safe = ['name', 'code', 'title', 'subject', 'email', 'city', 'country', 'studentId', 'lecturerId', 'registrationNo', 'academicYear', 'designation', 'firstName', 'lastName', 'username', 'status', 'day', 'room'];
  const fields = safe.filter(field => model.schema.path(field)?.instance === 'String');
  return fields.length ? { $or: fields.map(field => ({ [field]: literalSearch(search) })) } : { _id: { $in: [] } };
}
