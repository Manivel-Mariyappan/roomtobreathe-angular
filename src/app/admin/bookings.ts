import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { DataStore } from '../core/data-store';
import { DAY_KEYS, fmtDate, fmtTime, occupies, todayIST } from '../core/availability';
import { SERVICES, SITE } from '../data/content';
import { BookingRecord, BookingStatus, PaymentStatus } from '../data/models';
import { Icon } from '../shared/icon';
import { inr } from '../shared/util';
import { BOOKING_STATUS, PAYMENT_STATUS, STATUS_KEYS, download, serviceName, toCsv, when } from './admin-ui';

type View = 'upcoming' | 'today' | 'past' | 'all';
const PAGE = 25;

@Component({
  selector: 'app-admin-bookings',
  imports: [ReactiveFormsModule, Icon],
  templateUrl: './bookings.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminBookings {
  private readonly store = inject(DataStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly qp = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  protected readonly services = SERVICES;
  protected readonly st = BOOKING_STATUS;
  protected readonly pay = PAYMENT_STATUS;
  protected readonly statusKeys = STATUS_KEYS;
  protected readonly payKeys = Object.keys(PAYMENT_STATUS) as PaymentStatus[];
  protected readonly inr = inr;
  protected readonly svc = serviceName;
  protected readonly when = when;
  protected readonly fmtDate = fmtDate;
  protected readonly today = todayIST();
  protected readonly whoOptions = ['Myself', 'Me and my partner', 'My child or teenager', 'A family member'];

  protected readonly q = signal('');
  protected readonly status = signal<'all' | BookingStatus>('all');
  protected readonly service = signal('all');
  protected readonly view = signal<View>('upcoming');
  protected readonly limit = signal(PAGE);
  protected readonly editing = signal<BookingRecord | 'new' | null>(null);
  protected readonly message = signal('');
  protected readonly saveError = signal('');
  protected readonly confirmDelete = signal(false);

  protected readonly form = this.fb.nonNullable.group({
    service: ['individual-therapy', Validators.required],
    date: ['', Validators.required],
    time: ['', Validators.required],
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phone: [''],
    sessionFor: ['Myself'],
    firstSession: [false],
    notes: [''],
    status: ['confirmed' as BookingStatus],
    paymentStatus: ['unpaid' as PaymentStatus],
    paymentMethod: ['' as BookingRecord['payment']['method']],
    paymentReference: [''],
    meetingLink: ['', Validators.pattern(/^(https?:\/\/\S+)?$/)],
    adminNotes: [''],
  });
  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  protected readonly filtered = computed(() => {
    const q = this.q().trim().toLowerCase(), st = this.status(), sv = this.service(), v = this.view(), t = this.today;
    const rows = this.store.bookings().filter((b) =>
      (st === 'all' || b.status === st) && (sv === 'all' || b.service === sv) &&
      (v === 'all' || (v === 'upcoming' && b.date >= t) || (v === 'today' && b.date === t) || (v === 'past' && b.date < t)) &&
      (!q || [b.id, b.name, b.email, b.phone, b.payment.reference].some((x) => x.toLowerCase().includes(q))));
    return v === 'past' || v === 'all' ? [...rows].reverse() : rows;
  });
  protected readonly shown = computed(() => this.filtered().slice(0, this.limit()));
  protected readonly totals = computed(() => {
    const r = this.filtered();
    return { count: r.length, paid: r.filter((b) => b.payment.status === 'paid').reduce((n, b) => n + b.amount, 0) };
  });

  /** Weekly template times for the chosen date, for the time picker. */
  protected readonly timeOptions = computed(() => {
    const d = this.formValue().date;
    if (!d) return [];
    return this.store.settings()?.availability.weekly[DAY_KEYS[new Date(d + 'T00:00:00Z').getUTCDay()]] ?? [];
  });
  protected readonly clash = computed(() => {
    const { date, time } = this.formValue();
    const self = this.editing();
    const hold = this.store.settings()?.availability.holdMinutes ?? 15;
    return this.store.bookings().find((b) => b.date === date && b.time === time && (self === 'new' || b.id !== self?.id) && occupies(b, hold)) ?? null;
  });
  protected readonly blocked = computed(() => this.store.settings()?.blocked.find((b) => b.date === this.formValue().date) ?? null);

  constructor() {
    // Deep links: ?id=RTB-XXXXX opens a booking, ?new=1 opens the form, ?status= / ?view= preset filters.
    effect(() => {
      const p = this.qp();
      untracked(() => {
        const s = p.get('status'); if (s && s in BOOKING_STATUS) { this.status.set(s as BookingStatus); this.view.set('all'); }
        const v = p.get('view'); if (v && ['upcoming', 'today', 'past', 'all'].includes(v)) this.view.set(v as View);
        const id = p.get('id'); if (id) { const b = this.store.bookings().find((x) => x.id === id); if (b) { this.view.set('all'); this.open(b); } }
        if (p.get('new')) this.open('new');
      });
    });
  }

  protected setFilter<T>(sig: { set(v: T): void }, v: T) { sig.set(v); this.limit.set(PAGE); }

  protected open(b: BookingRecord | 'new') {
    this.saveError.set(''); this.message.set(''); this.confirmDelete.set(false);
    this.editing.set(b);
    if (b === 'new') {
      this.form.reset({ service: 'individual-therapy', date: this.today, time: '', status: 'confirmed', paymentStatus: 'unpaid', sessionFor: 'Myself' });
    } else {
      this.form.reset({
        service: b.service, date: b.date, time: b.time, name: b.name, email: b.email, phone: b.phone, sessionFor: b.sessionFor, firstSession: b.firstSession,
        notes: b.notes, status: b.status, paymentStatus: b.payment.status, paymentMethod: b.payment.method, paymentReference: b.payment.reference,
        meetingLink: b.meetingLink, adminNotes: b.adminNotes,
      });
    }
    requestAnimationFrame(() => document.querySelector<HTMLElement>('.admin-drawer h2')?.focus());
  }

  protected close() {
    this.editing.set(null);
    if (this.route.snapshot.queryParamMap.keys.some((k) => k === 'id' || k === 'new')) this.router.navigate([], { queryParams: {}, replaceUrl: true });
  }

  protected async save() {
    if (this.form.invalid) { this.form.markAllAsTouched(); this.saveError.set('Please complete the highlighted fields.'); return; }
    const v = this.form.getRawValue();
    const s = SERVICES.find((x) => x.slug === v.service)!;
    const cur = this.editing();
    const prevPay = cur !== 'new' && cur ? cur.payment : null;
    const payment = {
      status: v.paymentStatus, method: v.paymentStatus === 'unpaid' ? '' as const : v.paymentMethod || 'manual' as const, reference: v.paymentReference.trim(),
      paidAt: v.paymentStatus === 'paid' ? (prevPay?.status === 'paid' && prevPay.paidAt ? prevPay.paidAt : new Date().toISOString()) : prevPay?.paidAt ?? '',
    };
    const fields = {
      service: v.service, date: v.date, time: v.time, name: v.name.trim(), email: v.email.trim(), phone: v.phone.trim(), sessionFor: v.sessionFor,
      firstSession: v.firstSession, notes: v.notes, status: v.status, payment, meetingLink: v.meetingLink.trim(), adminNotes: v.adminNotes,
    };
    try {
      if (cur === 'new') {
        const rec = await this.store.createBooking({ ...fields, minutes: s.minutes, amount: s.price, source: 'admin' });
        this.editing.set(rec);
        this.message.set(`Booking ${rec.id} created.`);
      } else if (cur) {
        const changedService = cur.service !== v.service;
        const rec = await this.store.updateBooking(cur.id, { ...fields, ...(changedService ? { minutes: s.minutes, amount: s.price } : {}) });
        this.editing.set(rec);
        this.message.set('Changes saved.');
      }
      this.saveError.set('');
      this.form.markAsPristine();
    } catch (e) {
      this.saveError.set(e instanceof Error && e.message === 'SLOT_TAKEN' ? 'That time is already booked. Choose another time.' : 'Could not save. Please try again.');
    }
  }

  protected async remove() {
    const cur = this.editing();
    if (!cur || cur === 'new') return;
    await this.store.deleteBooking(cur.id);
    this.close();
  }

  protected quick(b: BookingRecord, status: BookingStatus) { this.store.updateBooking(b.id, { status }); }

  protected exportCsv() { download(`room-to-breathe-bookings-${this.today}.csv`, toCsv(this.filtered()), 'text/csv;charset=utf-8'); }

  protected mailto(b: BookingRecord): string {
    const confirmed = b.status === 'confirmed' && b.payment.status === 'paid';
    const subject = confirmed ? `Your Room to Breathe session is confirmed: ${fmtDate(b.date, { weekday: 'long', day: 'numeric', month: 'long' })}` : `Your Room to Breathe booking ${b.id}`;
    const lines = [`Dear ${b.name.split(' ')[0]},`, '',
      confirmed ? 'Thank you for booking with Room to Breathe. Your session is confirmed.' : 'Thank you for your booking request with Room to Breathe.', '',
      `Session: ${serviceName(b.service)} (${b.minutes} minutes)`, `Date and time: ${fmtDate(b.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, ${fmtTime(b.time)} IST`,
      `Booking reference: ${b.id}`,
      ...(b.meetingLink ? [`Video link: ${b.meetingLink}`] : []),
      ...(b.payment.status !== 'paid' ? ['', `To confirm your appointment, please complete the session fee of ${inr(b.amount)}.`] : []),
      '', 'Please join from a private, quiet space. If you need to reschedule, reply to this email at least 5 hours before your session.', '', 'Warm regards,', 'Room to Breathe'];
    return `mailto:${b.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
  }

  protected whatsapp(b: BookingRecord): string {
    let digits = b.phone.replace(/\D/g, '');
    if (digits.length === 10) digits = '91' + digits;
    const text = `Hello ${b.name.split(' ')[0]}, this is Room to Breathe about your ${serviceName(b.service)} session on ${fmtDate(b.date)} at ${fmtTime(b.time)} IST (ref ${b.id}).`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  }

  protected readonly siteEmail = SITE.email;
  protected readonly fmtTime = fmtTime;
}
