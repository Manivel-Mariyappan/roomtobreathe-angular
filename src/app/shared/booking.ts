import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { BOOKING, SERVICES, SITE } from '../data/content';
import { FormService } from '../core/form.service';
import { DataStore } from '../core/data-store';
import { RazorpayService } from '../core/razorpay.service';
import {
  Day,
  DAY_KEYS,
  IST_OFFSET,
  fmtDate,
  fmtTime,
  freeDays,
  slotStart,
} from '../core/availability';
import { BookingRecord } from '../data/models';
import { Icon } from './icon';
import { inr } from './util';

type Done = {
  via: 'paid' | 'request';
  id: string;
  label: string;
  reference: string;
  pay: string;
  ics: SafeUrl | null;
};
const STEP_FIELDS = [['service'], ['time'], ['name', 'email', 'phone', 'who', 'policy'], []];

// Steps: service, date/time (IST), details, review + pay. Without a Razorpay key the booking
// is saved as awaiting payment and the client gets the payment link / UPI id instead.
@Component({
  selector: 'app-booking',
  imports: [ReactiveFormsModule, RouterLink, Icon],
  templateUrl: './booking.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookingWizard {
  protected readonly services = SERVICES;
  protected readonly site = SITE;
  protected readonly fmtDate = fmtDate;
  protected readonly fmtTime = fmtTime;
  protected readonly inr = inr;
  protected readonly whoOptions = [
    'Myself',
    'Me and my partner',
    'My child or teenager',
    'A family member',
  ];
  protected readonly step = signal(0);
  protected readonly days = signal<Day[]>([]);
  protected readonly selectedDay = signal<Day | null>(null);
  protected readonly ready = signal(false);
  protected readonly sending = signal(false);
  protected readonly error = signal('');
  protected readonly done = signal<Done | null>(null);
  // saved but not paid yet (checkout closed), so a retry reuses it
  protected readonly pending = signal<BookingRecord | null>(null);

  private readonly fb = inject(FormBuilder);
  private readonly forms = inject(FormService);
  private readonly store = inject(DataStore);
  private readonly razorpay = inject(RazorpayService);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly route = inject(ActivatedRoute);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly form = this.fb.nonNullable.group({
    service: ['', Validators.required],
    date: [''],
    time: ['', Validators.required],
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.pattern(/^[0-9+()\s-]{8,}$/)]],
    firstSession: ['Yes, my first session'],
    who: ['', Validators.required],
    notes: [''],
    policy: [false, Validators.requiredTrue],
    _gotcha: [''],
  });

  constructor() {
    afterNextRender(async () => {
      try {
        await this.store.load();
      } catch {
        /* fall back to the built-in weekly template */
      }
      this.refreshDays();
      if (this.days().length) this.pickDay(this.days()[0]);
      const want = this.route.snapshot.queryParamMap.get('service');
      if (want && SERVICES.some((s) => s.slug === want)) {
        this.form.controls.service.setValue(want);
        this.step.set(1);
      }
      this.ready.set(true);
    });
  }

  protected keyId() {
    return this.store.settings()?.payments.razorpayKeyId ?? '';
  }
  protected upi() {
    return this.store.settings()?.payments.upiId || BOOKING.upiId;
  }

  private refreshDays() {
    const st = this.store.settings();
    const days = st
      ? freeDays(st, this.store.bookings(), Date.now(), this.pending()?.id)
      : this.templateDays();
    this.days.set(days);
    const keep = days.find((d) => d.iso === this.selectedDay()?.iso);
    if (keep) this.selectedDay.set(keep);
    else if (days.length) this.pickDay(days[0]);
  }

  // fallback when the data files can't be loaded
  private templateDays(): Day[] {
    const today = new Date(Date.now() + IST_OFFSET).toISOString().slice(0, 10);
    const out: Day[] = [];
    for (let k = 0; k < BOOKING.daysAhead; k++) {
      const d = new Date(today + 'T00:00:00Z');
      d.setUTCDate(d.getUTCDate() + k);
      const iso = d.toISOString().slice(0, 10);
      const slots = (BOOKING.weekly[DAY_KEYS[d.getUTCDay()]] ?? []).filter(
        (hm) => slotStart(iso, hm) - Date.now() >= BOOKING.minNoticeHours * 3600000,
      );
      if (slots.length) out.push({ iso, slots });
    }
    return out;
  }

  protected pickDay(d: Day) {
    this.selectedDay.set(d);
    this.form.patchValue({ date: d.iso, time: '' });
  }

  protected service() {
    return SERVICES.find((s) => s.slug === this.form.controls.service.value);
  }

  protected label(): string {
    const { date, time } = this.form.getRawValue();
    return date && time
      ? `${this.fmtDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, ${this.fmtTime(time)} IST`
      : '';
  }

  protected invalid(name: keyof typeof this.form.controls) {
    const c = this.form.controls[name];
    return c.invalid && c.touched;
  }

  protected onServiceChosen() {
    if (this.step() === 0) this.go(1);
  }

  protected next() {
    const fields = STEP_FIELDS[this.step()] as (keyof typeof this.form.controls)[];
    fields.forEach((f) => this.form.controls[f].markAsTouched());
    const bad = fields.find((f) => this.form.controls[f].invalid);
    if (bad) {
      this.focus(`[name="${bad}"]`);
      return;
    }
    this.go(this.step() + 1);
  }

  protected go(n: number) {
    if (n === 1 && this.ready()) this.refreshDays();
    this.step.set(n);
    if (!this.browser) return;
    requestAnimationFrame(() => {
      const el = this.host.nativeElement as HTMLElement;
      el.querySelector('.wizard')?.scrollIntoView({
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'start',
      });
      (el.querySelector('.wizard-step h2') as HTMLElement | null)?.focus({ preventScroll: true });
    });
  }

  private focus(sel: string) {
    if (this.browser)
      requestAnimationFrame(() =>
        (this.host.nativeElement as HTMLElement).querySelector<HTMLElement>(sel)?.focus(),
      );
  }

  protected async submit() {
    const s = this.service();
    if (!s || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.sending.set(true);
    this.error.set('');
    const v = this.form.getRawValue();
    try {
      let rec = this.pending();
      if (!rec || rec.service !== s.slug || rec.date !== v.date || rec.time !== v.time) {
        rec = await this.store.createBooking({
          service: s.slug,
          date: v.date,
          time: v.time,
          minutes: s.minutes,
          amount: s.price,
          name: v.name.trim(),
          email: v.email.trim(),
          phone: v.phone.trim(),
          firstSession: v.firstSession.startsWith('Yes'),
          sessionFor: v.who,
          notes: v.notes.trim(),
          source: 'website',
        });
        this.pending.set(rec);
      }
      const key = this.keyId();
      if (key) {
        const paid = await this.razorpay.pay({
          keyId: key,
          amount: rec.amount,
          currency: 'INR',
          businessName: this.store.settings()?.payments.businessName || SITE.name,
          themeColor: this.store.settings()?.payments.themeColor || '#1f3d33',
          description: `${s.name} · ${this.label()}`,
          bookingId: rec.id,
          name: rec.name,
          email: rec.email,
          phone: rec.phone,
          notes: { service: s.slug, slot: `${rec.date} ${rec.time} IST` },
        });
        rec = await this.store.updateBooking(rec.id, {
          status: 'confirmed',
          payment: {
            status: 'paid',
            method: 'razorpay',
            reference: paid.paymentId,
            paidAt: new Date().toISOString(),
          },
        });
      }
      this.notify(rec, s.name);
      this.pending.set(null);
      this.done.set({
        via: key ? 'paid' : 'request',
        id: rec.id,
        label: this.label(),
        reference: rec.payment.reference,
        pay: BOOKING.paymentLinks[s.slug] ?? '',
        ics: this.ics(s.slug, s.name, s.minutes, !!key),
      });
      this.focus('.booking-done');
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      if (msg === 'SLOT_TAKEN') {
        this.error.set(
          'Sorry, that time was just booked by someone else. Please choose another time.',
        );
        this.form.controls.time.setValue('');
        this.refreshDays();
        this.go(1);
      } else if (msg === 'DISMISSED') {
        this.error.set(
          `Payment was not completed, so your session is not booked yet. We are holding this time for ${this.store.settings()?.availability.holdMinutes ?? 15} minutes. You can try again.`,
        );
      } else {
        this.error.set(
          `${msg || 'Something went wrong.'} Please try again, or email us at ${SITE.email}.`,
        );
      }
    } finally {
      this.sending.set(false);
    }
  }

  private notify(b: BookingRecord, serviceName: string) {
    if (!this.forms.hasEndpoint) return;
    this.forms
      .submit(
        `${b.payment.status === 'paid' ? 'New paid booking' : 'Booking request'}: ${serviceName}, ${this.label()}`,
        {
          booking_id: b.id,
          service: serviceName,
          appointment: this.label(),
          fee: inr(b.amount),
          payment: b.payment.status,
          payment_ref: b.payment.reference,
          name: b.name,
          email: b.email,
          phone: b.phone,
          first_session: b.firstSession ? 'yes' : 'no',
          session_for: b.sessionFor,
          notes: b.notes,
        },
      )
      .catch(() => undefined);
  }

  private ics(slug: string, name: string, minutes: number, confirmed: boolean): SafeUrl | null {
    if (!this.browser) return null;
    const { date, time } = this.form.getRawValue();
    const start = slotStart(date, time);
    const z = (ms: number) =>
      new Date(ms)
        .toISOString()
        .replace(/[-:]/g, '')
        .replace(/\.\d{3}/, '');
    const body = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Room to Breathe//Booking//EN',
      'BEGIN:VEVENT',
      `UID:${start}-${slug}@roomtobreathe.in`,
      `DTSTAMP:${z(Date.now())}`,
      `DTSTART:${z(start)}`,
      `DTEND:${z(start + minutes * 60000)}`,
      `SUMMARY:${name} with Room to Breathe${confirmed ? '' : ' (awaiting payment)'}`,
      'DESCRIPTION:Online session. Your session link is shared with your booking confirmation.',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    return this.sanitizer.bypassSecurityTrustUrl(
      URL.createObjectURL(new Blob([body], { type: 'text/calendar' })),
    );
  }
}
