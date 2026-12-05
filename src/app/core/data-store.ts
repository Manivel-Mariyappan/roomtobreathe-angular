import { Injectable, PLATFORM_ID, Signal, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  AdminUser,
  BookingRecord,
  Enquiry,
  Service,
  StoreData,
  StoreSettings,
  Therapist,
} from '../data/models';
import { IN_PERSON, SERVICES, THERAPISTS } from '../data/content';
import { clash } from './availability';

export type NewBooking = Omit<
  BookingRecord,
  'id' | 'createdAt' | 'status' | 'payment' | 'meetingLink' | 'adminNotes'
> &
  Partial<Pick<BookingRecord, 'status' | 'payment' | 'meetingLink' | 'adminNotes'>>;
export type NewEnquiry = Omit<Enquiry, 'id' | 'createdAt' | 'status'>;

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
  abstract exportJson(): string;
  abstract importJson(text: string): Promise<void>;
  abstract reset(): Promise<void>;
}

const KEY = 'rtb-store-v1';
const VERSION = 2;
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
  return {
    ...d,
    version: VERSION,
    settings,
    services: Array.isArray(d.services) ? d.services : structuredClone(SERVICES),
    therapists,
    bookings: d.bookings.map((b) => ({
      ...b,
      therapistId: b.therapistId || lead,
      mode: b.mode || 'online',
    })),
  };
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
      // upgrade() is safe to repeat, so new defaults reach browsers with saved data too
      this.data.set(upgrade(saved));
      this.persist();
      return;
    }
    this.data.set(await this.seed());
    this.persist();
  }

  private async seed(): Promise<StoreData> {
    const [settings, bookings, enquiries, users] = await Promise.all([
      firstValueFrom(this.http.get<StoreSettings>('data/settings.json')),
      firstValueFrom(this.http.get<BookingRecord[]>('data/bookings.json')),
      firstValueFrom(this.http.get<Enquiry[]>('data/enquiries.json')),
      firstValueFrom(this.http.get<AdminUser[]>('data/users.json')),
    ]);
    return upgrade({
      version: VERSION,
      settings,
      services: structuredClone(SERVICES),
      therapists: structuredClone(THERAPISTS),
      bookings,
      enquiries,
      users,
    });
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
