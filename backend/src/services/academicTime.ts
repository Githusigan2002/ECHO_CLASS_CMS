import { RequestError } from '../middleware/accessControl.js';

export const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export function validTimeZone(value: unknown): string {
  if (typeof value !== 'string' || value.length > 100) throw new RequestError(400, 'An institution timezone is required.', { timeZone: 'Choose an IANA timezone.' });
  try { new Intl.DateTimeFormat('en', { timeZone: value }).format(); } catch { throw new RequestError(400, 'Invalid institution timezone.', { timeZone: 'Choose an IANA timezone, for example Asia/Colombo.' }); }
  return value;
}
export function instant(value: unknown, field: string): Date {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(value) || !Number.isFinite(Date.parse(value))) throw new RequestError(400, `${field} must include a valid date, time and UTC offset.`, { [field]: 'Use an ISO date/time with an explicit offset.' });
  localDate(value.slice(0, 10), field);
  return new Date(value);
}
export function localDate(value: unknown, field: string): string {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value) || !Number.isFinite(Date.parse(`${value}T00:00:00Z`)) || new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value) throw new RequestError(400, `${field} must be a valid calendar date.`, { [field]: 'Choose a valid date.' });
  return value;
}
function parts(date: Date, timeZone: string) {
  return Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(date).filter(part => part.type !== 'literal').map(part => [part.type, part.value]));
}
// Find both offsets across a DST transition. Nonexistent and ambiguous wall
// times are rejected rather than silently changing an administrator's schedule.
export function wallInstant(date: string, time: string, timeZone: string): Date {
  localDate(date, 'date'); validTimeZone(timeZone);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new RequestError(400, 'Times must use HH:mm.', { startTime: 'Use a valid 24-hour time.', endTime: 'Use a valid 24-hour time.' });
  const wall = Date.parse(`${date}T${time}:00Z`);
  const offsets = new Set<number>();
  for (const delta of [-36, -12, 0, 12, 36]) {
    const probe = new Date(wall + delta * 3600000), p = parts(probe, timeZone);
    offsets.add(Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`) - probe.getTime());
  }
  const matches = [...offsets].map(offset => new Date(wall - offset)).filter(candidate => { const p = parts(candidate, timeZone); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}` === `${date}T${time}`; });
  if (matches.length !== 1) throw new RequestError(400, 'This local time is ambiguous or does not exist in the institution timezone. Choose another time.');
  return matches[0];
}
export function dateInZone(date: Date, timeZone: string): string { const p = parts(date, timeZone); return `${p.year}-${p.month}-${p.day}`; }
export function weeklyOccurrences(row: Record<string, any>): Array<{ startsAt: Date; endsAt: Date }> {
  if (!weekdays.includes(row.day)) throw new RequestError(400, 'Choose a valid weekday.', { day: 'Choose a weekday.' });
  if (typeof row.startTime !== 'string' || typeof row.endTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(row.startTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(row.endTime) || row.endTime <= row.startTime) throw new RequestError(400, 'End time must be after start time on the same day. Use HH:mm.', { endTime: 'Choose a later end time.' });
  const start = localDate(row.validFrom, 'validFrom'), end = localDate(row.validUntil, 'validUntil');
  if (end < start || Date.parse(end) - Date.parse(start) > 366 * 86400000) throw new RequestError(400, 'Choose an inclusive timetable range of at most 366 days.');
  validTimeZone(row.timeZone);
  const result = [];
  for (let day = Date.parse(`${start}T00:00:00Z`); day <= Date.parse(`${end}T00:00:00Z`); day += 86400000) {
    const date = new Date(day);
    if (weekdays[date.getUTCDay()] !== row.day) continue;
    const key = date.toISOString().slice(0, 10);
    result.push({ startsAt: wallInstant(key, row.startTime, row.timeZone), endsAt: wallInstant(key, row.endTime, row.timeZone) });
  }
  if (!result.length) throw new RequestError(400, 'The selected date range contains no occurrence of this weekday.');
  return result;
}
export const normalizedRoom = (value: unknown) => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').toLowerCase() : '';
export const overlaps = (a: { startsAt: Date; endsAt: Date }, b: { startsAt: Date; endsAt: Date }) => a.startsAt < b.endsAt && b.startsAt < a.endsAt;
