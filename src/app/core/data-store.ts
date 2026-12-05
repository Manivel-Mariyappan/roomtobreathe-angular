import { Injectable, PLATFORM_ID, Signal, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { AdminUser, BookingRecord, Enquiry, StoreData, StoreSettings } from '../data/models';
import { occupies } from './availability';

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
  abstract load(): Promise<void>;
  abstract createBooking(b: NewBooking): Promise<BookingRecord>;
  abstract updateBooking(id: string, patch: Partial<BookingRecord>): Promise<BookingRecord>;
  abstract deleteBooking(id: string): Promise<void>;
  abstract createEnquiry(e: NewEnquiry): Promise<Enquiry>;
  abstract updateEnquiry(id: string, patch: Partial<Enquiry>): Promise<Enquiry>;
  abstract deleteEnquiry(id: string): Promise<void>;
  abstract saveSettings(s: StoreSettings): Promise<void>;
  abstract upsertUser(u: AdminUser): Promise<void>;
  abstract exportJson(): string;
  abstract importJson(text: string): Promise<void>;
  abstract reset(): Promise<void>;
}

const KEY = 'rtb-store-v1';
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

  load(): Promise<void> {
    if (!this.browser) return Promise.resolve();
    return (this.loading ??= this.init());
  }

  private async init() {
    const saved = this.read();
    if (saved) {
      // data saved before admin users existed: add the seed users
      if (!Array.isArray(saved.users))
        saved.users = await firstValueFrom(this.http.get<AdminUser[]>('data/users.json'));
      this.data.set(saved);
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
    return { version: 1, settings, bookings, enquiries, users };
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
    const clash = d.bookings.find(
      (x) =>
        x.date === b.date && x.time === b.time && occupies(x, d.settings.availability.holdMinutes),
    );
    if (clash) throw new Error('SLOT_TAKEN');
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
      bookings: [...s.bookings, rec].sort((x, y) =>
        (x.date + x.time).localeCompare(y.date + y.time),
      ),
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
        .sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time)),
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

  exportJson(): string {
    return JSON.stringify(this.data(), null, 2);
  }

  async importJson(text: string) {
    const d = JSON.parse(text) as StoreData;
    if (!d || !d.settings || !Array.isArray(d.bookings) || !Array.isArray(d.enquiries))
      throw new Error('This file is not a Room to Breathe data export.');
    this.data.set({
      ...d,
      users: Array.isArray(d.users) && d.users.length ? d.users : this.users(),
      version: 1,
    });
    this.persist();
  }

  async reset() {
    if (this.browser) localStorage.removeItem(KEY);
    this.data.set(await this.seed());
    this.persist();
  }
}
