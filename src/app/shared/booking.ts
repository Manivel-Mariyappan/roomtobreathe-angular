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
import { BOOKING, CONSENT_VERSION, IN_PERSON, MODE_LABELS, SITE } from '../data/content';
import { Catalog } from '../core/catalog';
import { FormService } from '../core/form.service';
import { DataStore } from '../core/data-store';
import { RazorpayService } from '../core/razorpay.service';
import {
  Day,
  eligible,
  fmtDate,
  fmtTime,
  freeDays,
  pickTherapist,
  slotStart,
} from '../core/availability';
import { BookingRecord, SessionMode, StoreSettings, Therapist } from '../data/models';
import { Icon } from './icon';
import { inr } from './util';

type Done = {
  via: 'paid' | 'request';
  mode: SessionMode;
  therapist: string;
  id: string;
  label: string;
  reference: string;
  pay: string;
  ics: SafeUrl | null;
};
const STEP_FIELDS = [
  ['service'],
  ['time'],
  [
    'name',
    'email',
    'phone',
    'who',
    'emergencyName',
    'emergencyPhone',
    'guardian',
    'consent',
    'policy',
  ],
  [],
];
const PHONE = /^[0-9+()\s-]{8,}$/;

// Steps: service, format/therapist/time (IST), details, review + pay. Without a Razorpay key the booking
// is saved as awaiting payment and the client gets the payment link / UPI id instead.
@Component({
  selector: 'app-booking',
  imports: [ReactiveFormsModule, RouterLink, Icon],
  templateUrl: './booking.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookingWizard {
  private readonly catalog = inject(Catalog);
  protected readonly services = this.catalog.services;
  protected readonly inPerson = this.catalog.inPerson;
  protected readonly catalogOffersInPerson = this.catalog.offersInPerson;
  protected readonly modeLabels = MODE_LABELS;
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
    mode: ['online' as SessionMode],
    therapist: [''], // empty: first available
    date: [''],
    time: ['', Validators.required],
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.pattern(/^[0-9+()\s-]{8,}$/)]],
    firstSession: ['Yes, my first session'],
    who: ['', Validators.required],
    notes: [''],
    // asked before a first session; only used if we're seriously worried about safety
    emergencyName: [''],
    emergencyPhone: [''],
    guardian: [false],
    consent: [false, Validators.requiredTrue],
    policy: [false, Validators.requiredTrue],
    _gotcha: [''],
  });

  constructor() {
    this.form.controls.firstSession.valueChanges.subscribe(() => this.fitIntake());
    this.form.controls.who.valueChanges.subscribe(() => this.fitIntake());
    this.fitIntake();
    afterNextRender(async () => {
      try {
        await this.store.load();
      } catch {
        /* fall back to the built-in weekly template */
      }
      this.refreshDays();
      if (this.days().length) this.pickDay(this.days()[0]);
      const want = this.route.snapshot.queryParamMap.get('service');
      if (want && this.services().some((s) => s.slug === want)) {
        this.form.controls.service.setValue(want);
        this.fitChoices();
        this.refreshDays();
        this.step.set(1);
      }
      this.ready.set(true);
    });
  }

  protected firstTime() {
    return this.form.controls.firstSession.value.startsWith('Yes');
  }
  protected forChild() {
    return this.form.controls.who.value === 'My child or teenager';
  }

  // emergency contact for first sessions, guardian consent for under-18s
  private fitIntake() {
    const c = this.form.controls;
    const first = this.firstTime();
    c.emergencyName.setValidators(first ? Validators.required : null);
    c.emergencyPhone.setValidators(
      first ? [Validators.required, Validators.pattern(PHONE)] : Validators.pattern(PHONE),
    );
    c.guardian.setValidators(this.forChild() ? Validators.requiredTrue : null);
    [c.emergencyName, c.emergencyPhone, c.guardian].forEach((x) =>
      x.updateValueAndValidity({ emitEvent: false }),
    );
  }

  protected keyId() {
    return this.store.settings()?.payments.razorpayKeyId ?? '';
  }
  protected upi() {
    return this.store.settings()?.payments.upiId || BOOKING.upiId;
  }

  // the store's settings, or a stand-in when the data files can't be loaded
  private settings(): StoreSettings {
    return (
      this.store.settings() ?? {
        availability: {
          daysAhead: BOOKING.daysAhead,
          minNoticeHours: BOOKING.minNoticeHours,
          holdMinutes: 15,
          bufferMinutes: 15,
        },
        blocked: [],
        inPerson: IN_PERSON,
        payments: {
          razorpayKeyId: '',
          upiId: '',
          currency: 'INR',
          businessName: SITE.name,
          themeColor: '#1f3d33',
        },
      }
    );
  }

  // therapists who take the chosen service in the chosen format
  protected readonly team = signal<Therapist[]>([]);

  protected modes(): SessionMode[] {
    return this.service()?.modes ?? ['online'];
  }

  // keep the format and therapist valid for the chosen service
  private fitChoices() {
    const v = this.form.getRawValue();
    const modes = this.modes();
    if (!modes.includes(v.mode)) this.form.controls.mode.setValue(modes[0]);
    const team = eligible(this.catalog.therapists(), v.service, this.form.controls.mode.value);
    this.team.set(team);
    if (v.therapist && !team.some((t) => t.id === v.therapist))
      this.form.controls.therapist.setValue('');
  }

  protected onChoiceChanged() {
    this.fitChoices();
    this.form.controls.time.setValue('');
    this.refreshDays();
  }

  protected therapistName(id = this.form.controls.therapist.value) {
    return this.catalog.therapists().find((t) => t.id === id)?.name ?? '';
  }

  private refreshDays() {
    const v = this.form.getRawValue();
    const days = v.service
      ? freeDays(this.settings(), this.catalog.therapists(), this.store.bookings(), {
          service: v.service,
          mode: v.mode,
          minutes: this.service()?.minutes,
          therapistId: v.therapist,
          ignoreId: this.pending()?.id,
        })
      : [];
    this.days.set(days);
    const keep = days.find((d) => d.iso === this.selectedDay()?.iso);
    if (keep) this.selectedDay.set(keep);
    else if (days.length) this.pickDay(days[0]);
  }

  protected pickDay(d: Day) {
    this.selectedDay.set(d);
    this.form.patchValue({ date: d.iso, time: '' });
  }

  protected service() {
    return this.catalog.service(this.form.controls.service.value);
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
    this.fitChoices();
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
    if (n === 1 && this.ready()) {
      this.fitChoices();
      this.refreshDays();
    }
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
      const same =
        rec &&
        rec.service === s.slug &&
        rec.mode === v.mode &&
        rec.date === v.date &&
        rec.time === v.time &&
        (!v.therapist || rec.therapistId === v.therapist);
      if (!rec || !same) {
        const who = pickTherapist(
          this.settings(),
          this.catalog.therapists(),
          this.store.bookings(),
          {
            service: s.slug,
            mode: v.mode,
            minutes: s.minutes,
            therapistId: v.therapist,
            date: v.date,
            time: v.time,
          },
        );
        if (!who) throw new Error('SLOT_TAKEN');
        rec = await this.store.createBooking({
          service: s.slug,
          therapistId: who.id,
          mode: v.mode,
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
          intake: {
            emergencyName: v.emergencyName.trim(),
            emergencyPhone: v.emergencyPhone.trim(),
            guardianConsent: this.forChild() && v.guardian,
            consentAt: new Date().toISOString(),
            consentVersion: CONSENT_VERSION,
            consentBy: 'client',
          },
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
        mode: rec.mode,
        therapist: this.therapistName(rec.therapistId),
        id: rec.id,
        label: this.label(),
        reference: rec.payment.reference,
        pay: BOOKING.paymentLinks[s.slug] ?? '',
        ics: this.ics(s.slug, s.name, s.minutes, !!key, rec.mode),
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
          format: MODE_LABELS[b.mode],
          therapist: this.therapistName(b.therapistId),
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

  private ics(
    slug: string,
    name: string,
    minutes: number,
    confirmed: boolean,
    mode: SessionMode,
  ): SafeUrl | null {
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
      ...(mode === 'online'
        ? ['DESCRIPTION:Online session. Your video link is shared with your booking confirmation.']
        : [
            `LOCATION:${(this.inPerson().address || this.inPerson().location).replace(/[,;]/g, '\\$&')}`,
            `DESCRIPTION:In-person session. ${this.inPerson().note}`.replace(/[,;]/g, '\\$&'),
          ]),
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    return this.sanitizer.bypassSecurityTrustUrl(
      URL.createObjectURL(new Blob([body], { type: 'text/calendar' })),
    );
  }
}
