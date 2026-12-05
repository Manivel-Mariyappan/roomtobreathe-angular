import { Injectable, PLATFORM_ID, Signal, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  AdminUser,
  AnalyticsDay,
  BookingRecord,
  ClientPackage,
  DiscountCode,
  Enquiry,
  Feedback,
  GrowthData,
  Service,
  SessionPackage,
  StoreData,
  StoreSettings,
  Therapist,
  WaitlistEntry,
} from '../data/models';
import { IN_PERSON, SERVICES, THERAPISTS } from '../data/content';
import { clash, todayIST } from './availability';

export type NewBooking = Omit<
  BookingRecord,
  'id' | 'createdAt' | 'status' | 'payment' | 'meetingLink' | 'adminNotes'
> &
  Partial<Pick<BookingRecord, 'status' | 'payment' | 'meetingLink' | 'adminNotes'>>;
export type NewEnquiry = Omit<Enquiry, 'id' | 'createdAt' | 'status'>;
export type NewWaitlistEntry = Omit<WaitlistEntry, 'id' | 'createdAt' | 'status'>;
export type NewFeedback = Omit<Feedback, 'id' | 'createdAt'>;
export type NewClientPackage = Omit<ClientPackage, 'id' | 'boughtAt'>;
export type TrackEvent =
  | { kind: 'view'; page: string; source: string; newVisitor: boolean }
  | { kind: 'booking_start' | 'booking_done' };

// Data for the booking page and the admin. For now it's the JSON files in public/data plus
// localStorage. Once the API is ready, add an ApiStore with the same methods and swap it in here.
@Injectable({ providedIn: 'root', useFactory: () => inject(LocalJsonStore) })
export abstract class DataStore {
  abstract readonly ready: Signal<boolean>;
  abstract readonly bookings: Signal<BookingRecord[]>;
  abstract readonly enquiries: Signal<Enquiry[]>;
  abstract readonly settings: Signal<StoreSettings | null>;
  abstract readonly users: Signal<AdminUser[]>;
  abstract readonly services: Signal<Service[]>;
  abstract readonly therapists: Signal<Therapist[]>;
  abstract readonly packages: Signal<SessionPackage[]>;
  abstract readonly clientPackages: Signal<ClientPackage[]>;
  abstract readonly discounts: Signal<DiscountCode[]>;
  abstract readonly waitlist: Signal<WaitlistEntry[]>;
  abstract readonly feedback: Signal<Feedback[]>;
  abstract readonly analytics: Signal<AnalyticsDay[]>;
  abstract load(): Promise<void>;
  abstract createBooking(b: NewBooking): Promise<BookingRecord>;
  abstract updateBooking(id: string, patch: Partial<BookingRecord>): Promise<BookingRecord>;
  abstract deleteBooking(id: string): Promise<void>;
  abstract createEnquiry(e: NewEnquiry): Promise<Enquiry>;
  abstract updateEnquiry(id: string, patch: Partial<Enquiry>): Promise<Enquiry>;
  abstract deleteEnquiry(id: string): Promise<void>;
  abstract saveSettings(s: StoreSettings): Promise<void>;
  abstract upsertUser(u: AdminUser): Promise<void>;
  abstract restoreDemoLogin(): Promise<void>;
  abstract saveService(svc: Service, previousSlug?: string): Promise<void>;
  abstract saveTherapist(t: Therapist): Promise<void>;
  abstract savePackage(p: SessionPackage): Promise<void>;
  abstract createClientPackage(p: NewClientPackage): Promise<ClientPackage>;
  abstract updateClientPackage(id: string, patch: Partial<ClientPackage>): Promise<void>;
  abstract deleteClientPackage(id: string): Promise<void>;
  abstract saveDiscount(d: DiscountCode, previousCode?: string): Promise<void>;
  abstract deleteDiscount(code: string): Promise<void>;
  abstract createWaitlist(w: NewWaitlistEntry): Promise<WaitlistEntry>;
  abstract updateWaitlist(id: string, patch: Partial<WaitlistEntry>): Promise<WaitlistEntry>;
  abstract deleteWaitlist(id: string): Promise<void>;
  abstract createFeedback(f: NewFeedback): Promise<Feedback>;
  abstract updateFeedback(id: string, patch: Partial<Feedback>): Promise<void>;
  abstract track(e: TrackEvent): Promise<void>;
  abstract exportJson(): string;
  abstract importJson(text: string): Promise<void>;
  abstract reset(): Promise<void>;
}

const KEY = 'rtb-store-v1';
const VERSION = 3;
const bySlotTime = (x: BookingRecord, y: BookingRecord) =>
  (x.date + x.time).localeCompare(y.date + y.time);
const byOrder = <T extends { order: number }>(list: T[]) =>
  [...list].sort((a, b) => a.order - b.order);

// seed accounts replace saved ones with the same username; everyone else is kept
function mergeUsers(saved: AdminUser[], seed: AdminUser[]): AdminUser[] {
  const names = new Set(seed.map((u) => u.username.toLowerCase()));
  return [...saved.filter((u) => !names.has(u.username.toLowerCase())), ...seed];
}

// Brings older saves up to date. Version 1 had one weekly timetable and no services,
// therapists or session modes, so that timetable becomes the lead therapist's.
function upgrade(d: StoreData): StoreData {
  const settings = structuredClone(d.settings) as StoreSettings & {
    availability: { weekly?: Record<string, string[]> };
  };
  let therapists = Array.isArray(d.therapists) ? d.therapists : structuredClone(THERAPISTS);
  const oldWeekly = settings.availability.weekly;
  if (oldWeekly && !Array.isArray(d.therapists))
    therapists = therapists.map((t, i) => (i === 0 ? { ...t, weekly: oldWeekly } : t));
  delete settings.availability.weekly;
  const place = { ...IN_PERSON, ...settings.inPerson };
  // nothing entered yet: use the default practice details
  if (!place.address) Object.assign(place, IN_PERSON, { rooms: place.rooms });
  settings.inPerson = place;
  settings.availability.bufferMinutes ??= 15;
  const lead = therapists[0]?.id ?? '';
  // payout share for the reports; seed therapists bring their own, anyone else gets 60%
  therapists = therapists.map((t) => ({
    ...t,
    payoutPercent: t.payoutPercent ?? THERAPISTS.find((x) => x.id === t.id)?.payoutPercent ?? 60,
  }));
  let services = Array.isArray(d.services) ? d.services : structuredClone(SERVICES);
  // version 3 added the free discovery call; offer it once to saves made before that
  if ((d.version ?? 1) < 3 && !services.some((x) => x.slug === 'discovery-call')) {
    const call = SERVICES.find((x) => x.slug === 'discovery-call');
    if (call) {
      services = [...services, structuredClone(call)];
      therapists = therapists.map((t) =>
        t.modes.includes('online') ? { ...t, services: [...t.services, call.slug] } : t,
      );
    }
  }
  return {
    ...d,
    packages: d.packages ?? [],
    clientPackages: d.clientPackages ?? [],
    discounts: d.discounts ?? [],
    waitlist: d.waitlist ?? [],
    feedback: d.feedback ?? [],
    analytics: d.analytics ?? [],
    version: VERSION,
    settings,
    services,
    therapists,
    bookings: d.bookings.map((b) => ({
      ...b,
      therapistId: b.therapistId || lead,
      mode: b.mode || 'online',
    })),
  };
}
// replace the matching item, or add it at the end
function upsert<T>(list: T[], item: T, same: (x: T) => boolean): T[] {
  return list.some(same) ? list.map((x) => (same(x) ? item : x)) : [...list, item];
}

const ID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newId = (prefix: string, n = 5) =>
  prefix +
  Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => ID_CHARS[x % ID_CHARS.length]).join(
    '',
  );

@Injectable({ providedIn: 'root' })
export class LocalJsonStore extends DataStore {
  private readonly http = inject(HttpClient);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly data = signal<StoreData | null>(null);
  private loading: Promise<void> | null = null;

  readonly ready = computed(() => !!this.data());
  readonly bookings = computed(() => this.data()?.bookings ?? []);
  readonly enquiries = computed(() => this.data()?.enquiries ?? []);
  readonly settings = computed(() => this.data()?.settings ?? null);
  readonly users = computed(() => this.data()?.users ?? []);
  readonly services = computed(() => byOrder(this.data()?.services ?? []));
  readonly therapists = computed(() => byOrder(this.data()?.therapists ?? []));
  readonly packages = computed(() => this.data()?.packages ?? []);
  readonly clientPackages = computed(() => this.data()?.clientPackages ?? []);
  readonly discounts = computed(() => this.data()?.discounts ?? []);
  readonly waitlist = computed(() => this.data()?.waitlist ?? []);
  readonly feedback = computed(() => this.data()?.feedback ?? []);
  readonly analytics = computed(() => this.data()?.analytics ?? []);

  load(): Promise<void> {
    if (!this.browser) return Promise.resolve();
    return (this.loading ??= this.init());
  }

  private async init() {
    const saved = this.read();
    if (saved) {
      // data saved before admin users existed: add the seed users
      // no users saved, or nobody left who can sign in as owner: bring back the seed accounts
      const canSignIn =
        Array.isArray(saved.users) && saved.users.some((u) => u.active && u.role === 'Owner');
      if (!canSignIn) saved.users = mergeUsers(saved.users ?? [], await this.seedUsers());
      // saved before packages, the waitlist and feedback existed: add their demo records
      if (!Array.isArray(saved.waitlist)) Object.assign(saved, await this.seedGrowth());
      if (!Array.isArray(saved.analytics)) saved.analytics = await this.seedAnalytics();
      // upgrade() is safe to repeat, so new defaults reach browsers with saved data too
      this.data.set(upgrade(saved));
      this.persist();
      return;
    }
    this.data.set(await this.seed());
    this.persist();
  }

  private async seed(): Promise<StoreData> {
    const [settings, bookings, enquiries, users, growth] = await Promise.all([
      firstValueFrom(this.http.get<StoreSettings>('data/settings.json')),
      firstValueFrom(this.http.get<BookingRecord[]>('data/bookings.json')),
      firstValueFrom(this.http.get<Enquiry[]>('data/enquiries.json')),
      firstValueFrom(this.http.get<AdminUser[]>('data/users.json')),
      this.seedGrowth(),
    ]);
    return upgrade({
      version: VERSION,
      settings,
      services: structuredClone(SERVICES),
      therapists: structuredClone(THERAPISTS),
      bookings,
      enquiries,
      users,
      ...growth,
      analytics: await this.seedAnalytics(),
    });
  }

  // demo visits; loaded on demand so website visitors don't download the generator
  private async seedAnalytics() {
    const { demoAnalytics } = await import('./growth');
    return demoAnalytics();
  }

  private seedGrowth() {
    return firstValueFrom(this.http.get<GrowthData>('data/growth.json'));
  }

  private read(): StoreData | null {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as StoreData) : null;
    } catch {
      return null;
    }
  }
  private persist() {
    if (this.browser && this.data()) localStorage.setItem(KEY, JSON.stringify(this.data()));
  }
  private mutate(fn: (d: StoreData) => StoreData) {
    this.data.update((d) => (d ? fn(d) : d));
    this.persist();
  }
  private async need(): Promise<StoreData> {
    await this.load();
    const d = this.data();
    if (!d) throw new Error('Data store unavailable');
    return d;
  }

  async createBooking(b: NewBooking): Promise<BookingRecord> {
    const d = await this.need();
    // checked again here, in case someone else took the time while the client was deciding
    if (clash(d.settings, d.bookings, b)) throw new Error('SLOT_TAKEN');
    const rec: BookingRecord = {
      status: 'pending_payment',
      payment: { status: 'unpaid', method: '', reference: '', paidAt: '' },
      meetingLink: '',
      adminNotes: '',
      ...b,
      id: newId('RTB-'),
      createdAt: new Date().toISOString(),
    };
    this.mutate((s) => ({
      ...s,
      bookings: [...s.bookings, rec].sort(bySlotTime),
    }));
    return rec;
  }

  async updateBooking(id: string, patch: Partial<BookingRecord>): Promise<BookingRecord> {
    await this.need();
    let out: BookingRecord | undefined;
    this.mutate((s) => ({
      ...s,
      bookings: s.bookings
        .map((b) => (b.id === id ? (out = { ...b, ...patch, id }) : b))
        .sort(bySlotTime),
    }));
    if (!out) throw new Error('Booking not found');
    return out;
  }

  async deleteBooking(id: string) {
    await this.need();
    this.mutate((s) => ({ ...s, bookings: s.bookings.filter((b) => b.id !== id) }));
  }

  async createEnquiry(e: NewEnquiry): Promise<Enquiry> {
    await this.need();
    const rec: Enquiry = {
      ...e,
      id: newId('ENQ-', 6),
      createdAt: new Date().toISOString(),
      status: 'new',
    };
    this.mutate((s) => ({ ...s, enquiries: [rec, ...s.enquiries] }));
    return rec;
  }

  async updateEnquiry(id: string, patch: Partial<Enquiry>): Promise<Enquiry> {
    await this.need();
    let out: Enquiry | undefined;
    this.mutate((s) => ({
      ...s,
      enquiries: s.enquiries.map((e) => (e.id === id ? (out = { ...e, ...patch, id }) : e)),
    }));
    if (!out) throw new Error('Enquiry not found');
    return out;
  }

  async deleteEnquiry(id: string) {
    await this.need();
    this.mutate((s) => ({ ...s, enquiries: s.enquiries.filter((e) => e.id !== id) }));
  }

  async saveSettings(settings: StoreSettings) {
    await this.need();
    this.mutate((s) => ({ ...s, settings }));
  }

  async upsertUser(u: AdminUser) {
    await this.need();
    this.mutate((s) => ({
      ...s,
      users: s.users.some((x) => x.id === u.id)
        ? s.users.map((x) => (x.id === u.id ? u : x))
        : [...s.users, u],
    }));
  }

  async saveService(svc: Service, previousSlug = svc.slug) {
    await this.need();
    this.mutate((s) => {
      const exists = s.services.some((x) => x.slug === previousSlug);
      const renamed = previousSlug !== svc.slug;
      return {
        ...s,
        services: exists
          ? s.services.map((x) => (x.slug === previousSlug ? svc : x))
          : [...s.services, svc],
        // keep bookings and therapists pointing at the service if its slug changed
        bookings: renamed
          ? s.bookings.map((b) => (b.service === previousSlug ? { ...b, service: svc.slug } : b))
          : s.bookings,
        therapists: renamed
          ? s.therapists.map((t) => ({
              ...t,
              services: t.services.map((x) => (x === previousSlug ? svc.slug : x)),
            }))
          : s.therapists,
      };
    });
  }

  async saveTherapist(t: Therapist) {
    await this.need();
    this.mutate((s) => ({
      ...s,
      therapists: s.therapists.some((x) => x.id === t.id)
        ? s.therapists.map((x) => (x.id === t.id ? t : x))
        : [...s.therapists, t],
    }));
  }

  async savePackage(p: SessionPackage) {
    await this.need();
    this.mutate((s) => ({ ...s, packages: upsert(s.packages, p, (x) => x.id === p.id) }));
  }

  async createClientPackage(p: NewClientPackage): Promise<ClientPackage> {
    await this.need();
    const rec: ClientPackage = { ...p, id: newId('PKG-'), boughtAt: new Date().toISOString() };
    this.mutate((s) => ({ ...s, clientPackages: [rec, ...s.clientPackages] }));
    return rec;
  }

  async updateClientPackage(id: string, patch: Partial<ClientPackage>) {
    await this.need();
    this.mutate((s) => ({
      ...s,
      clientPackages: s.clientPackages.map((p) => (p.id === id ? { ...p, ...patch, id } : p)),
    }));
  }

  async deleteClientPackage(id: string) {
    await this.need();
    this.mutate((s) => ({ ...s, clientPackages: s.clientPackages.filter((p) => p.id !== id) }));
  }

  async saveDiscount(d: DiscountCode, previousCode = d.code) {
    await this.need();
    this.mutate((s) => ({
      ...s,
      discounts: upsert(s.discounts, d, (x) => x.code === previousCode),
    }));
  }

  async deleteDiscount(code: string) {
    await this.need();
    this.mutate((s) => ({ ...s, discounts: s.discounts.filter((d) => d.code !== code) }));
  }

  async createWaitlist(w: NewWaitlistEntry): Promise<WaitlistEntry> {
    await this.need();
    const rec: WaitlistEntry = {
      ...w,
      id: newId('WL-'),
      createdAt: new Date().toISOString(),
      status: 'waiting',
    };
    this.mutate((s) => ({ ...s, waitlist: [rec, ...s.waitlist] }));
    return rec;
  }

  async updateWaitlist(id: string, patch: Partial<WaitlistEntry>): Promise<WaitlistEntry> {
    await this.need();
    let out: WaitlistEntry | undefined;
    this.mutate((s) => ({
      ...s,
      waitlist: s.waitlist.map((w) => (w.id === id ? (out = { ...w, ...patch, id }) : w)),
    }));
    if (!out) throw new Error('Waitlist entry not found');
    return out;
  }

  async deleteWaitlist(id: string) {
    await this.need();
    this.mutate((s) => ({ ...s, waitlist: s.waitlist.filter((w) => w.id !== id) }));
  }

  async createFeedback(f: NewFeedback): Promise<Feedback> {
    await this.need();
    const rec: Feedback = { ...f, id: newId('FB-'), createdAt: new Date().toISOString() };
    this.mutate((s) => ({ ...s, feedback: [rec, ...s.feedback] }));
    return rec;
  }

  async updateFeedback(id: string, patch: Partial<Feedback>) {
    await this.need();
    this.mutate((s) => ({
      ...s,
      feedback: s.feedback.map((f) => (f.id === id ? { ...f, ...patch, id } : f)),
    }));
  }

  // Adds to today's totals. Only called once the visitor has accepted analytics cookies.
  async track(e: TrackEvent) {
    await this.need();
    const date = todayIST();
    this.mutate((s) => {
      const days = [...s.analytics];
      let day = days.find((d) => d.date === date);
      if (!day) {
        day = {
          date,
          views: 0,
          visitors: 0,
          bookingStarts: 0,
          bookingsDone: 0,
          pages: {},
          sources: {},
        };
        days.push(day);
      }
      day = { ...day, pages: { ...day.pages }, sources: { ...day.sources } };
      if (e.kind === 'view') {
        day.views++;
        day.pages[e.page] = (day.pages[e.page] ?? 0) + 1;
        if (e.newVisitor) {
          day.visitors++;
          day.sources[e.source] = (day.sources[e.source] ?? 0) + 1;
        }
      } else if (e.kind === 'booking_start') day.bookingStarts++;
      else day.bookingsDone++;
      const i = days.findIndex((d) => d.date === date);
      days[i] = day;
      // about a year is plenty for the reports
      return { ...s, analytics: days.slice(-400) };
    });
  }

  // Phase 1 only: put the seed accounts back as they ship (password included)
  async restoreDemoLogin() {
    await this.need();
    const seed = await this.seedUsers();
    this.mutate((s) => ({ ...s, users: mergeUsers(s.users, seed) }));
  }

  private seedUsers() {
    return firstValueFrom(this.http.get<AdminUser[]>('data/users.json'));
  }

  exportJson(): string {
    return JSON.stringify(this.data(), null, 2);
  }

  async importJson(text: string) {
    const d = JSON.parse(text) as StoreData;
    if (!d || !d.settings || !Array.isArray(d.bookings) || !Array.isArray(d.enquiries))
      throw new Error('This file is not a Room to Breathe data export.');
    this.data.set(
      upgrade({
        ...d,
        users: Array.isArray(d.users) && d.users.length ? d.users : this.users(),
      }),
    );
    this.persist();
  }

  async reset() {
    if (this.browser) localStorage.removeItem(KEY);
    this.data.set(await this.seed());
    this.persist();
  }
}
