import {
  AnalyticsDay,
  BookingRecord,
  ClientPackage,
  DiscountCode,
  StoreSettings,
  Therapist,
  WaitTime,
  WaitlistEntry,
} from '../data/models';
import { DAY_KEYS, addDays, freeDays, todayIST } from './availability';

/* ---------- packages ---------- */

// credits already used: every booking paid with the package that wasn't cancelled
export function creditsUsed(p: ClientPackage, bookings: BookingRecord[]): number {
  return bookings.filter((b) => b.packageId === p.id && b.status !== 'cancelled').length;
}
export function creditsLeft(p: ClientPackage, bookings: BookingRecord[]): number {
  return Math.max(0, p.sessions - creditsUsed(p, bookings));
}
export function packageState(
  p: ClientPackage,
  bookings: BookingRecord[],
  today = todayIST(),
): 'unpaid' | 'expired' | 'used' | 'active' {
  if (p.payment.status !== 'paid') return 'unpaid';
  if (creditsLeft(p, bookings) === 0) return 'used';
  if (p.expires && p.expires < today) return 'expired';
  return 'active';
}

/* ---------- discount codes ---------- */

export const normaliseCode = (code: string) => code.trim().toUpperCase().replace(/\s+/g, '');

export function codeUses(code: string, bookings: BookingRecord[]): number {
  return bookings.filter((b) => b.discount?.code === code && b.status !== 'cancelled').length;
}

export function discountAmount(d: DiscountCode, price: number): number {
  const off = d.type === 'percent' ? Math.round((price * d.value) / 100) : d.value;
  return Math.min(price, Math.max(0, off));
}

export interface CodeContext {
  service: string;
  price: number;
  firstSession: boolean;
  email: string;
  phone: string;
  date: string; // session date
}
export type CodeResult =
  | { kind: 'discount'; code: string; amount: number; label: string }
  | { kind: 'package'; id: string; left: number; label: string }
  | { kind: 'error'; message: string };

const digits = (s: string) => (s || '').replace(/\D/g, '').slice(-10);

// One box on the booking page takes both discount codes and package codes (PKG-...).
export function checkCode(
  input: string,
  ctx: CodeContext,
  data: { discounts: DiscountCode[]; clientPackages: ClientPackage[]; bookings: BookingRecord[] },
  today = todayIST(),
): CodeResult {
  const code = normaliseCode(input);
  if (!code) return { kind: 'error', message: 'Enter a code.' };

  const pkg = data.clientPackages.find((p) => p.id === code);
  if (pkg) {
    // a package code only works for the person who bought it
    const mine =
      (ctx.email && pkg.email.toLowerCase() === ctx.email.trim().toLowerCase()) ||
      (digits(ctx.phone).length === 10 && digits(pkg.phone) === digits(ctx.phone));
    if (!mine)
      return {
        kind: 'error',
        message: 'This package belongs to someone else. Use the email or phone it was bought with.',
      };
    if (pkg.service !== ctx.service)
      return { kind: 'error', message: 'This package is for a different service.' };
    const state = packageState(pkg, data.bookings, today);
    if (state === 'unpaid')
      return { kind: 'error', message: 'This package has not been paid for yet.' };
    if (state === 'used')
      return { kind: 'error', message: 'All the sessions in this package have been used.' };
    if (state === 'expired' || pkg.expires < ctx.date)
      return { kind: 'error', message: 'This package will have expired by the session date.' };
    const left = creditsLeft(pkg, data.bookings);
    return {
      kind: 'package',
      id: pkg.id,
      left,
      label: `Package session (${left} of ${pkg.sessions} left)`,
    };
  }

  const d = data.discounts.find((x) => x.code === code);
  if (!d || !d.active) return { kind: 'error', message: "We don't recognise that code." };
  if (d.validFrom && today < d.validFrom)
    return { kind: 'error', message: 'This code is not active yet.' };
  if (d.validTo && today > d.validTo) return { kind: 'error', message: 'This code has expired.' };
  if (d.services.length && !d.services.includes(ctx.service))
    return { kind: 'error', message: "This code can't be used for this service." };
  if (d.firstSessionOnly && !ctx.firstSession)
    return { kind: 'error', message: 'This code is for first sessions only.' };
  if (d.maxUses && codeUses(d.code, data.bookings) >= d.maxUses)
    return { kind: 'error', message: 'This code has been fully used.' };
  const amount = discountAmount(d, ctx.price);
  return {
    kind: 'discount',
    code: d.code,
    amount,
    label: d.type === 'percent' ? `${d.code} (${d.value}% off)` : `${d.code} (₹${d.value} off)`,
  };
}

/* ---------- waitlist ---------- */

export const WAIT_TIMES: { id: WaitTime; label: string; from: string; to: string }[] = [
  { id: 'morning', label: 'Morning (before 12)', from: '00:00', to: '12:00' },
  { id: 'afternoon', label: 'Afternoon (12 to 5)', from: '12:00', to: '17:00' },
  { id: 'evening', label: 'Evening (after 5)', from: '17:00', to: '24:00' },
];
export const WEEKDAYS = [
  { id: 'mon', label: 'Mon' },
  { id: 'tue', label: 'Tue' },
  { id: 'wed', label: 'Wed' },
  { id: 'thu', label: 'Thu' },
  { id: 'fri', label: 'Fri' },
  { id: 'sat', label: 'Sat' },
  { id: 'sun', label: 'Sun' },
];

export interface OpenSlot {
  date: string;
  time: string;
}

// open times that suit someone on the waitlist, soonest first
export function waitMatches(
  w: Pick<WaitlistEntry, 'service' | 'mode' | 'therapistId' | 'days' | 'times'>,
  s: StoreSettings,
  therapists: Therapist[],
  bookings: BookingRecord[],
  minutes: number,
  limit = 6,
): OpenSlot[] {
  const days = freeDays(s, therapists, bookings, {
    service: w.service,
    mode: w.mode,
    minutes,
    therapistId: w.therapistId,
  });
  const out: OpenSlot[] = [];
  for (const d of days) {
    const key = DAY_KEYS[new Date(d.iso + 'T00:00:00Z').getUTCDay()];
    if (w.days.length && !w.days.includes(key)) continue;
    for (const t of d.slots) {
      const fits =
        !w.times.length ||
        WAIT_TIMES.some((x) => w.times.includes(x.id) && t >= x.from && t < x.to);
      if (fits) out.push({ date: d.iso, time: t });
      if (out.length >= limit) return out;
    }
  }
  return out;
}

/* ---------- analytics ---------- */

// Made-up but believable visits for the demo, the same on every load.
export function demoAnalytics(today = todayIST(), days = 120): AnalyticsDay[] {
  let seed = 7;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const pages = [
    ['/', 0.32],
    ['/book-online', 0.14],
    ['/service-page/individual-therapy', 0.1],
    ['/anxiety-stress', 0.09],
    ['/take-an-assessment', 0.08],
    ['/service-page/couple-therapy', 0.07],
    ['/relationships-family', 0.05],
    ['/about-us', 0.05],
    ['/contact-us', 0.05],
    ['/faq', 0.03],
    ['/depression-mood-concerns', 0.02],
  ] as const;
  const sources = [
    ['Google', 0.46],
    ['Direct', 0.22],
    ['Instagram', 0.17],
    ['WhatsApp', 0.09],
    ['Referral', 0.06],
  ] as const;
  const out: AnalyticsDay[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    const dow = new Date(date + 'T00:00:00Z').getUTCDay();
    // slow, steady growth with quieter weekends
    const base = 18 + (days - i) * 0.22;
    const visitors = Math.round(base * (dow === 0 || dow === 6 ? 0.7 : 1) * (0.8 + rand() * 0.4));
    const views = Math.round(visitors * (2.1 + rand() * 0.8));
    const split = (list: readonly (readonly [string, number])[], total: number) =>
      Object.fromEntries(
        list.map(([k, share]) => [k, Math.round(total * share * (0.85 + rand() * 0.3))]),
      );
    const bookingStarts = Math.round(visitors * (0.05 + rand() * 0.03));
    out.push({
      date,
      views,
      visitors,
      bookingStarts,
      bookingsDone: Math.round(bookingStarts * (0.3 + rand() * 0.2)),
      pages: split(pages, views),
      sources: split(sources, visitors),
    });
  }
  return out;
}
