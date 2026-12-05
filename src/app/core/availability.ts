import { BookingRecord, StoreSettings } from '../data/models';

export interface Day { iso: string; slots: string[] }
export const IST_OFFSET = 330 * 60000;
export const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/** UTC epoch ms for an IST date + time. */
export function slotStart(iso: string, hm: string): number {
  const [y, mo, d] = iso.split('-').map(Number);
  const [h, mi] = hm.split(':').map(Number);
  return Date.UTC(y, mo - 1, d, h, mi) - IST_OFFSET;
}

export function todayIST(now = Date.now()): string {
  return new Date(now + IST_OFFSET).toISOString().slice(0, 10);
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** A booking occupies its slot when it is confirmed/attended, or awaiting payment inside the hold window. */
export function occupies(b: BookingRecord, holdMinutes: number, now = Date.now()): boolean {
  if (b.status === 'confirmed' || b.status === 'completed' || b.status === 'no_show') return true;
  if (b.status === 'pending_payment') return now - Date.parse(b.createdAt) < holdMinutes * 60000 || b.source === 'admin';
  return false;
}

/** Bookable days from the weekly template, minus blocked dates, taken slots and the minimum-notice window. */
export function freeDays(s: StoreSettings, bookings: BookingRecord[], now = Date.now(), ignoreId = ''): Day[] {
  const a = s.availability;
  const blocked = new Set(s.blocked.map((b) => b.date));
  const taken = new Set(bookings.filter((b) => b.id !== ignoreId && occupies(b, a.holdMinutes, now)).map((b) => `${b.date} ${b.time}`));
  const start = todayIST(now);
  const out: Day[] = [];
  for (let k = 0; k < a.daysAhead; k++) {
    const iso = addDays(start, k);
    if (blocked.has(iso)) continue;
    const dow = new Date(iso + 'T00:00:00Z').getUTCDay();
    const slots = (a.weekly[DAY_KEYS[dow]] ?? [])
      .filter((hm) => !taken.has(`${iso} ${hm}`) && slotStart(iso, hm) - now >= a.minNoticeHours * 3600000);
    if (slots.length) out.push({ iso, slots });
  }
  return out;
}

export function fmtDate(iso: string, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }): string {
  return new Date(iso + 'T00:00:00Z').toLocaleDateString('en-IN', { timeZone: 'UTC', ...o });
}

export function fmtTime(hm: string): string {
  let [h, m] = hm.split(':').map(Number);
  const ap = h >= 12 ? 'pm' : 'am';
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, '0')} ${ap}`;
}
