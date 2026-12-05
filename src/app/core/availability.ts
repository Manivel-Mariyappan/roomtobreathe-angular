import { BookingRecord, SessionMode, StoreSettings, Therapist } from '../data/models';

export interface Day {
  iso: string;
  slots: string[];
}
export const IST_OFFSET = 330 * 60000;
export const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

// IST date + time -> epoch ms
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

// unpaid website bookings only hold the slot for holdMinutes
export function occupies(b: BookingRecord, holdMinutes: number, now = Date.now()): boolean {
  if (b.status === 'confirmed' || b.status === 'completed' || b.status === 'no_show') return true;
  if (b.status === 'pending_payment')
    return now - Date.parse(b.createdAt) < holdMinutes * 60000 || b.source === 'admin';
  return false;
}

export interface SlotQuery {
  service: string;
  mode: SessionMode;
  minutes?: number; // length of the session being booked
  therapistId?: string; // empty means anyone who offers the service
  ignoreId?: string; // a booking to leave out, e.g. the one being edited
  now?: number;
}

export interface Wanted {
  therapistId: string;
  date: string;
  time: string;
  minutes: number;
  mode: SessionMode;
  ignoreId?: string;
  now?: number;
}

const DEFAULT_MINUTES = 60;

// Why a session can't go at this time: the therapist is busy (including the gap they need
// between sessions), or every therapy room is taken for an in-person session. Null when free.
export function clash(
  s: StoreSettings,
  bookings: BookingRecord[],
  w: Wanted,
): 'therapist' | 'room' | null {
  const gap = (s.availability.bufferMinutes ?? 0) * 60000;
  const start = slotStart(w.date, w.time);
  const end = start + w.minutes * 60000;
  const live = bookings.filter(
    (b) =>
      b.date === w.date && b.id !== w.ignoreId && occupies(b, s.availability.holdMinutes, w.now),
  );
  const overlaps = (b: BookingRecord, pad: number) => {
    const bs = slotStart(b.date, b.time);
    const be = bs + (b.minutes || DEFAULT_MINUTES) * 60000;
    return start < be + pad && bs < end + pad;
  };
  if (live.some((b) => b.therapistId === w.therapistId && overlaps(b, gap))) return 'therapist';
  if (w.mode === 'in_person') {
    const rooms = Math.max(1, s.inPerson?.rooms ?? 1);
    if (live.filter((b) => b.mode === 'in_person' && overlaps(b, 0)).length >= rooms) return 'room';
  }
  return null;
}

// therapists who take this service in this format
export function eligible(therapists: Therapist[], service: string, mode: SessionMode): Therapist[] {
  return therapists
    .filter((t) => t.active && t.services.includes(service) && t.modes.includes(mode))
    .sort((a, b) => a.order - b.order);
}

// open start times for one therapist, by date
export function therapistDays(
  s: StoreSettings,
  t: Therapist,
  bookings: BookingRecord[],
  o: { minutes?: number; mode?: SessionMode; now?: number; ignoreId?: string } = {},
): Map<string, string[]> {
  const a = s.availability;
  const now = o.now ?? Date.now();
  const off = new Set([...s.blocked, ...(t.daysOff ?? [])].map((b) => b.date));
  const first = todayIST(now);
  const out = new Map<string, string[]>();
  for (let k = 0; k < a.daysAhead; k++) {
    const iso = addDays(first, k);
    if (off.has(iso)) continue;
    const dow = new Date(iso + 'T00:00:00Z').getUTCDay();
    const slots = (t.weekly[DAY_KEYS[dow]] ?? []).filter(
      (hm) =>
        slotStart(iso, hm) - now >= a.minNoticeHours * 3600000 &&
        !clash(s, bookings, {
          therapistId: t.id,
          date: iso,
          time: hm,
          minutes: o.minutes ?? DEFAULT_MINUTES,
          mode: o.mode ?? 'online',
          ignoreId: o.ignoreId,
          now,
        }),
    );
    if (slots.length) out.set(iso, slots);
  }
  return out;
}

// What the booking page offers: with no therapist chosen, a time shows if anyone is free.
export function freeDays(
  s: StoreSettings,
  therapists: Therapist[],
  bookings: BookingRecord[],
  q: SlotQuery,
): Day[] {
  const pool = eligible(therapists, q.service, q.mode).filter(
    (t) => !q.therapistId || t.id === q.therapistId,
  );
  const merged = new Map<string, Set<string>>();
  for (const t of pool)
    for (const [iso, slots] of therapistDays(s, t, bookings, q)) {
      const set = merged.get(iso) ?? new Set<string>();
      slots.forEach((x) => set.add(x));
      merged.set(iso, set);
    }
  return [...merged.entries()]
    .sort(([x], [y]) => x.localeCompare(y))
    .map(([iso, set]) => ({ iso, slots: [...set].sort() }));
}

// For "no preference": the first free therapist, preferring whoever has fewer sessions that day.
export function pickTherapist(
  s: StoreSettings,
  therapists: Therapist[],
  bookings: BookingRecord[],
  q: SlotQuery & { date: string; time: string },
): Therapist | undefined {
  const load = (id: string) =>
    bookings.filter((b) => b.therapistId === id && b.date === q.date && b.status !== 'cancelled')
      .length;
  return eligible(therapists, q.service, q.mode)
    .filter((t) => !q.therapistId || t.id === q.therapistId)
    .filter((t) => therapistDays(s, t, bookings, q).get(q.date)?.includes(q.time))
    .sort((a, b) => load(a.id) - load(b.id) || a.order - b.order)[0];
}

export function fmtDate(
  iso: string,
  o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' },
): string {
  return new Date(iso + 'T00:00:00Z').toLocaleDateString('en-IN', { timeZone: 'UTC', ...o });
}

export function fmtTime(hm: string): string {
  let [h, m] = hm.split(':').map(Number);
  const ap = h >= 12 ? 'pm' : 'am';
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, '0')} ${ap}`;
}
