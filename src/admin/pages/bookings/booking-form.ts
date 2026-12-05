import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  NgbActiveOffcanvas,
  NgbDateStruct,
  NgbInputDatepicker,
  NgbOffcanvas,
} from '@ng-bootstrap/ng-bootstrap';
import { NgOptionTemplateDirective, NgSelectComponent } from '@ng-select/ng-select';
import { DataStore } from '../../../app/core/data-store';
import { DAY_KEYS, clash, fmtDate, fmtTime, todayIST } from '../../../app/core/availability';
import { creditsLeft, packageState } from '../../../app/core/growth';
import { CONSENT_VERSION } from '../../../app/data/content';
import {
  BookingRecord,
  BookingStatus,
  Intake,
  PaymentStatus,
  SessionMode,
} from '../../../app/data/models';
import { AdminAuthService } from '../../core/admin-auth.service';
import { sameClient } from '../../core/clients';
import { AdminAlerts } from '../../core/alerts.service';
import {
  BOOKING_STATUS,
  BOOKING_STATUS_KEYS,
  PAYMENT_METHODS,
  PAYMENT_STATUS,
  MODES,
  SESSION_FOR,
  formatInr,
  tenDigits,
} from '../../core/labels';
import { Lookups } from '../../core/lookups';
import { Access } from '../../core/access';
import { fromStruct, toStruct } from '../../core/ngb-dates';
import { NumbersOnlyDirective } from '../../core/numbers-only.directive';
import { AdminCard } from '../../shared/admin-card';
import { ClientHistory } from '../../shared/client-history';
import { formatDateTime } from '../../shared/grid';

type Method = BookingRecord['payment']['method'];

// every half hour from 07:00 to 21:00, for days without a weekly schedule
const ALL_TIMES = Array.from(
  { length: 29 },
  (_, i) => `${String(7 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`,
);

@Component({
  selector: 'app-booking-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    NgSelectComponent,
    NgOptionTemplateDirective,
    NgbInputDatepicker,
    NumbersOnlyDirective,
    AdminCard,
    ClientHistory,
  ],
  templateUrl: './booking-form.html',
  host: { class: 'd-flex flex-column h-100' },
})
export class BookingForm implements OnInit {
  private readonly store = inject(DataStore);
  private readonly fb = inject(FormBuilder);
  private readonly alerts = inject(AdminAlerts);
  private readonly names = inject(Lookups);
  readonly access = inject(Access);
  private readonly auth = inject(AdminAuthService);
  readonly offcanvas = inject(NgbActiveOffcanvas);
  private readonly panels = inject(NgbOffcanvas);
  readonly formatInr = formatInr;
  readonly formatDateTime = formatDateTime;

  // null when adding
  booking: BookingRecord | null = null;
  // starting values for a new booking (from an enquiry, or "book next visit")
  prefill: Partial<BookingRecord> | null = null;

  readonly submitted = signal(false);
  // active services, plus the booking's own one if it has since been switched off
  readonly services = computed(() =>
    this.store
      .services()
      .filter((s) => s.active || s.slug === this.booking?.service)
      .map((s) => ({
        id: s.slug,
        label: `${s.name} · ${s.duration} · ${formatInr(s.price)}`,
      })),
  );
  readonly statuses = BOOKING_STATUS_KEYS.map((k) => ({ id: k, label: BOOKING_STATUS[k].label }));
  readonly payStatuses = (Object.keys(PAYMENT_STATUS) as PaymentStatus[]).map((k) => ({
    id: k,
    label: PAYMENT_STATUS[k].label,
  }));
  readonly methods = PAYMENT_METHODS;
  readonly sessionFor = SESSION_FOR;
  readonly minDate = toStruct(todayIST())!;

  readonly form = this.fb.group({
    service: this.fb.control<string | null>(null, Validators.required),
    mode: this.fb.nonNullable.control<SessionMode>('online'),
    therapistId: this.fb.control<string | null>(null, Validators.required),
    date: this.fb.control<NgbDateStruct | null>(null, Validators.required),
    time: this.fb.control<string | null>(null, Validators.required),
    meetingLink: this.fb.nonNullable.control('', Validators.pattern(/^(https:\/\/\S+)?$/)),
    name: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(80)]),
    email: this.fb.nonNullable.control('', [Validators.required, Validators.email]),
    mobile: this.fb.nonNullable.control('', [Validators.required, Validators.pattern(/^\d{10}$/)]),
    sessionFor: this.fb.nonNullable.control('Myself'),
    firstSession: this.fb.nonNullable.control(true),
    notes: this.fb.nonNullable.control(''),
    status: this.fb.nonNullable.control<BookingStatus>('confirmed'),
    paymentStatus: this.fb.nonNullable.control<PaymentStatus>('unpaid'),
    paymentMethod: this.fb.control<Method | null>(null),
    paymentReference: this.fb.nonNullable.control(''),
    amount: this.fb.nonNullable.control<string | number>(''),
    adminNotes: this.fb.nonNullable.control(''),
    nextVisitDate: this.fb.control<NgbDateStruct | null>(null),
    nextVisitNotes: this.fb.nonNullable.control('', Validators.maxLength(1000)),
    emergencyName: this.fb.nonNullable.control('', Validators.maxLength(80)),
    emergencyPhone: this.fb.nonNullable.control('', Validators.pattern(/^(\+?[0-9()\s-]{8,})?$/)),
  });
  // consent on file: from this booking, or recorded here by staff
  readonly consent = signal<{ at: string; version: string; by: string; guardian: boolean } | null>(
    null,
  );
  // consent the client already gave on an earlier booking
  readonly earlierConsent = computed(() => {
    const v = this.value();
    const who = { email: v.email ?? '', phone: v.mobile ?? '' };
    return (
      this.store
        .bookings()
        .filter((b) => b.id !== this.booking?.id && !!b.intake?.consentAt && sameClient(who, b))
        .map((b) => b.intake!)
        .sort((a, b) => b.consentAt.localeCompare(a.consentAt))
        .at(0) ?? null
    );
  });
  // what the card shows: this booking's consent, else the client's earlier one
  readonly consentOnFile = computed(() => {
    const own = this.consent();
    if (own) return { ...own, earlier: false };
    const e = this.earlierConsent();
    return e
      ? {
          at: e.consentAt,
          version: e.consentVersion,
          by: e.consentBy,
          guardian: e.guardianConsent,
          earlier: true,
        }
      : null;
  });

  readonly value = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });

  readonly service = computed(() =>
    this.store.services().find((s) => s.slug === this.value().service),
  );
  readonly modes = computed(() =>
    MODES.filter((m) => (this.service()?.modes ?? ['online']).includes(m.id)),
  );
  readonly inPerson = computed(() => this.store.settings()?.inPerson);
  readonly isOnline = computed(() => this.value().mode !== 'in_person');
  readonly therapist = computed(() =>
    this.store.therapists().find((t) => t.id === this.value().therapistId),
  );
  // who takes this service in this format (the booking's own therapist always stays listed)
  readonly therapists = computed(() => {
    const v = this.value();
    return this.access
      .therapists()
      .filter(
        (t) =>
          t.id === this.booking?.therapistId ||
          (t.active &&
            t.services.includes(v.service ?? '') &&
            t.modes.includes(v.mode ?? 'online')),
      )
      .map((t) => ({ id: t.id, label: t.name, role: t.role }));
  });

  readonly dateIso = computed(() => fromStruct(this.value().date));
  // a practice closure or the therapist's own day off
  readonly blocked = computed(() => {
    const iso = this.dateIso();
    return (
      this.store.settings()?.blocked.find((b) => b.date === iso) ??
      this.therapist()?.daysOff.find((b) => b.date === iso) ??
      null
    );
  });

  // the therapist's times for the chosen day, with their booked ones disabled
  readonly times = computed(() => {
    const iso = this.dateIso();
    const t = this.therapist();
    if (!iso || !t) return [];
    const weekly = t.weekly[DAY_KEYS[new Date(iso + 'T00:00:00Z').getUTCDay()]] ?? [];
    const base = weekly.length ? weekly : ALL_TIMES;
    const list = [
      ...new Set([...base, ...(this.booking?.date === iso ? [this.booking.time] : [])]),
    ].sort();
    const settings = this.store.settings();
    const minutes = this.service()?.minutes ?? 60;
    const mode = this.value().mode ?? 'online';
    return list.map((time) => {
      const why = settings
        ? clash(settings, this.store.bookings(), {
            therapistId: t.id,
            date: iso,
            time,
            minutes,
            mode,
            ignoreId: this.booking?.id,
          })
        : null;
      return {
        id: time,
        label: !why
          ? fmtTime(time)
          : `${fmtTime(time)} · ${why === 'room' ? 'no room free' : `${t.name} is busy`}`,
        disabled: !!why,
      };
    });
  });

  readonly price = computed(() => this.service()?.price ?? 0);
  readonly isPaid = computed(() => this.value().paymentStatus !== 'unpaid');

  // paid with a credit from one of the client's packages
  readonly packageUsed = signal('');
  // a package this client could use for this service
  readonly availablePackage = computed(() => {
    const v = this.value();
    const client = { email: v.email ?? '', phone: v.mobile ?? '' };
    const date = fromStruct(v.date) || todayIST();
    return this.store
      .clientPackages()
      .find(
        (p) =>
          p.service === v.service &&
          sameClient(client, p) &&
          packageState(p, this.store.bookings()) === 'active' &&
          p.expires >= date,
      );
  });
  readonly packageLeft = computed(() => {
    const p = this.availablePackage();
    return p ? creditsLeft(p, this.store.bookings()) : 0;
  });
  readonly feedback = computed(() =>
    this.booking ? this.store.feedback().find((f) => f.bookingId === this.booking!.id) : undefined,
  );

  usePackage(): void {
    const p = this.availablePackage();
    if (!p) return;
    this.packageUsed.set(p.id);
    this.form.patchValue({
      amount: 0,
      paymentStatus: 'paid',
      paymentMethod: 'package',
      paymentReference: p.id,
    });
  }

  stopUsingPackage(): void {
    this.packageUsed.set('');
    this.form.patchValue({
      amount: this.price(),
      paymentStatus: 'unpaid',
      paymentMethod: null,
      paymentReference: '',
    });
  }

  // the link opens our feedback page for this session
  feedbackLink(): string {
    const b = this.booking!;
    const url = new URL(`feedback?ref=${b.id}`, document.baseURI).href;
    const text = `Hello ${b.name.split(' ')[0]}, thank you for your session with Room to Breathe. If you have two minutes, we'd value your honest feedback. It goes only to the practice: ${url}`;
    return `https://wa.me/91${tenDigits(b.phone)}?text=${encodeURIComponent(text)}`;
  }

  async feedbackAsked(): Promise<void> {
    const b = this.booking!;
    this.booking = await this.store.updateBooking(b.id, {
      feedbackAskedAt: new Date().toISOString(),
    });
  }

  // greys out blocked days in the calendar
  readonly markBlocked = (d: NgbDateStruct) => {
    const iso = fromStruct(d);
    return (
      !!this.store.settings()?.blocked.some((b) => b.date === iso) ||
      !!this.therapist()?.daysOff.some((b) => b.date === iso)
    );
  };

  ngOnInit(): void {
    const b = this.booking;
    this.packageUsed.set(b?.packageId ?? '');
    if (b) {
      this.form.patchValue({
        service: b.service,
        mode: b.mode,
        therapistId: b.therapistId,
        date: toStruct(b.date),
        time: b.time,
        meetingLink: b.meetingLink,
        name: b.name,
        email: b.email,
        mobile: tenDigits(b.phone),
        sessionFor: b.sessionFor || 'Myself',
        firstSession: b.firstSession,
        notes: b.notes,
        status: b.status,
        paymentStatus: b.payment.status,
        paymentMethod: b.payment.method || null,
        paymentReference: b.payment.reference,
        amount: b.amount,
        adminNotes: b.adminNotes,
        nextVisitDate: toStruct(b.nextVisit?.date ?? ''),
        nextVisitNotes: b.nextVisit?.notes ?? '',
        emergencyName: b.intake?.emergencyName ?? '',
        emergencyPhone: b.intake?.emergencyPhone ?? '',
      });
      if (b.intake?.consentAt)
        this.consent.set({
          at: b.intake.consentAt,
          version: b.intake.consentVersion,
          by: b.intake.consentBy,
          guardian: b.intake.guardianConsent,
        });
    } else {
      const f = this.prefill;
      this.form.patchValue({
        date: toStruct(f?.date || todayIST()),
        ...(f && {
          service: f.service ?? null,
          mode: f.mode ?? 'online',
          therapistId: f.therapistId ?? null,
          name: f.name ?? '',
          email: f.email ?? '',
          mobile: tenDigits(f.phone ?? ''),
          sessionFor: f.sessionFor || 'Myself',
          firstSession: f.firstSession ?? true,
          amount: f.amount ?? '',
          // e.g. a time offered to someone on the waitlist
          time: f.time || null,
        }),
      });
    }
    // a new service sets the default fee and may rule out the format or therapist;
    // the time must be picked again for a new date or therapist
    this.form.controls.service.valueChanges.subscribe((slug) => {
      const s = this.store.services().find((x) => x.slug === slug);
      if (!s) return;
      this.form.controls.amount.setValue(s.price);
      if (!s.modes.includes(this.form.controls.mode.value))
        this.form.controls.mode.setValue(s.modes[0]);
      this.fitTherapist();
    });
    this.form.controls.mode.valueChanges.subscribe(() => this.fitTherapist());
    this.form.controls.therapistId.valueChanges.subscribe(() =>
      this.form.controls.time.setValue(null),
    );
    this.form.controls.date.valueChanges.subscribe(() => this.form.controls.time.setValue(null));
    // paid / refunded needs a payment method
    this.form.controls.paymentStatus.valueChanges.subscribe((st) => {
      const m = this.form.controls.paymentMethod;
      m.setValidators(st === 'unpaid' ? null : Validators.required);
      if (st === 'unpaid') m.setValue(null);
      m.updateValueAndValidity();
    });
    if (b && b.payment.status !== 'unpaid')
      this.form.controls.paymentMethod.setValidators(Validators.required);
  }

  // keep the therapist if they still fit, otherwise pick the only one, or none
  private fitTherapist() {
    const c = this.form.controls.therapistId;
    const list = this.therapists();
    if (list.some((t) => t.id === c.value)) return;
    c.setValue(list.length === 1 ? list[0].id : null);
  }

  invalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || this.submitted());
  }

  async save(): Promise<void> {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      void this.alerts.error(
        'Please check the form',
        'Service, therapist, date, time, client name, a valid email and a valid 10-digit mobile number are required. A paid booking needs a payment method, and the video link must start with https://.',
      );
      return;
    }
    const v = this.form.getRawValue();
    const date = fromStruct(v.date);
    const s = this.service()!;
    if (this.times().find((t) => t.id === v.time)?.disabled) {
      void this.alerts.error(
        'Time not available',
        `${fmtTime(v.time!)} on ${fmtDate(date)} overlaps another session (or the gap between sessions, or every room is in use). Choose another time.`,
      );
      return;
    }
    if (
      this.blocked() &&
      !(await this.alerts.confirm(
        'This day is marked off',
        `${fmtDate(date)} is marked as ${this.blocked()!.reason || 'unavailable'}. Save the booking anyway?`,
        'Save anyway',
        'warning',
      ))
    )
      return;
    if (
      this.booking &&
      !(await this.alerts.confirm(
        'Save changes to this booking?',
        `${this.booking.id} · ${v.name}`,
      ))
    )
      return;

    const prev = this.booking?.payment;
    const fields = {
      service: s.slug,
      therapistId: v.therapistId!,
      mode: v.mode,
      minutes: s.minutes,
      date,
      time: v.time!,
      amount: Number(v.amount) || s.price,
      name: v.name.trim(),
      email: v.email.trim(),
      phone: `+91 ${v.mobile.slice(0, 5)} ${v.mobile.slice(5)}`,
      sessionFor: v.sessionFor,
      firstSession: v.firstSession,
      notes: v.notes.trim(),
      status: v.status,
      meetingLink: v.mode === 'online' ? v.meetingLink.trim() : '',
      nextVisit:
        v.nextVisitDate || v.nextVisitNotes.trim()
          ? { date: fromStruct(v.nextVisitDate), notes: v.nextVisitNotes.trim() }
          : undefined,
      enquiryId: this.booking?.enquiryId ?? this.prefill?.enquiryId,
      packageId: this.packageUsed() || undefined,
      intake: this.intake(v.emergencyName, v.emergencyPhone),
      adminNotes: v.adminNotes.trim(),
      payment: {
        status: v.paymentStatus,
        method: (v.paymentStatus === 'unpaid' ? '' : (v.paymentMethod ?? 'manual')) as Method,
        reference: v.paymentReference.trim(),
        paidAt: v.paymentStatus === 'unpaid' ? '' : prev?.paidAt || new Date().toISOString(),
      },
    };
    try {
      const rec = this.booking
        ? await this.store.updateBooking(this.booking.id, fields)
        : await this.store.createBooking({ ...fields, source: 'admin' });
      // an enquiry that turned into a session is answered
      if (!this.booking && fields.enquiryId)
        await this.store.updateEnquiry(fields.enquiryId, {
          bookingId: rec.id,
          status: 'replied',
          followUp: '',
        });
      this.offcanvas.close(rec);
      void this.alerts.success(
        this.booking ? 'Booking updated' : 'Booking added',
        `${rec.id} · ${rec.name}`,
      );
    } catch (e) {
      void this.alerts.error(
        'Could not save',
        e instanceof Error && e.message === 'SLOT_TAKEN'
          ? 'That time was just booked. Choose another time.'
          : 'Please try again.',
      );
    }
  }

  // consent given on paper, by email or WhatsApp: note who recorded it and when
  async recordConsent(): Promise<void> {
    const guardian = this.form.controls.sessionFor.value === 'My child or teenager';
    if (
      !(await this.alerts.confirm(
        'Record consent as received?',
        guardian
          ? 'Confirm a parent or guardian has read and agreed to the consent to therapy for the young person.'
          : 'Confirm the client has read and agreed to the consent to therapy (on paper, by email or by message).',
        'Yes, record it',
      ))
    )
      return;
    this.consent.set({
      at: new Date().toISOString(),
      version: CONSENT_VERSION,
      by: this.auth.currentUser()?.fullName || 'Admin',
      guardian,
    });
    this.form.markAsDirty();
  }

  // a new booking for the same client, on the suggested date if one was set
  async bookNextVisit(): Promise<void> {
    const b = this.booking;
    if (!b) return;
    if (
      this.form.dirty &&
      !(await this.alerts.confirm(
        'Discard unsaved changes?',
        'Save this booking first if you want to keep your changes.',
        'Discard',
        'warning',
      ))
    )
      return;
    this.offcanvas.dismiss();
    const ref = this.panels.open(BookingForm, {
      position: 'end',
      panelClass: 'rtb-offcanvas-xl',
      backdrop: 'static',
      ariaLabelledBy: 'booking-form-title',
    });
    (ref.componentInstance as BookingForm).prefill = {
      service: b.service,
      mode: b.mode,
      therapistId: b.therapistId,
      name: b.name,
      email: b.email,
      phone: b.phone,
      sessionFor: b.sessionFor,
      firstSession: false,
      date: b.nextVisit?.date && b.nextVisit.date >= todayIST() ? b.nextVisit.date : '',
    };
  }

  async remove(): Promise<void> {
    const b = this.booking;
    if (!b) return;
    if (
      !(await this.alerts.confirmDelete(
        `Delete booking ${b.id}?`,
        `${b.name} · ${fmtDate(b.date)}, ${fmtTime(b.time)}. To keep a record, set the status to Cancelled instead.`,
      ))
    )
      return;
    await this.store.deleteBooking(b.id);
    this.offcanvas.close();
    void this.alerts.toast('Booking deleted');
  }

  // pre-written confirmation email
  mailto(): string {
    const b = this.booking!;
    const paid = b.payment.status === 'paid';
    const subject = paid
      ? `Your Room to Breathe session is confirmed: ${fmtDate(b.date, { weekday: 'long', day: 'numeric', month: 'long' })}`
      : `Your Room to Breathe booking ${b.id}`;
    const lines = [
      `Dear ${b.name.split(' ')[0]},`,
      '',
      paid
        ? 'Thank you for booking with Room to Breathe. Your session is confirmed.'
        : 'Thank you for your booking request with Room to Breathe.',
      '',
      `Session: ${this.names.serviceName(b.service)} (${b.minutes} minutes)`,
      `Therapist: ${this.names.therapistName(b.therapistId)}`,
      `Date and time: ${fmtDate(b.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, ${fmtTime(b.time)} IST`,
      `Booking reference: ${b.id}`,
      ...(b.mode === 'in_person' ? this.placeLines() : []),
      ...(b.mode === 'online' && b.meetingLink ? [`Video link: ${b.meetingLink}`] : []),
      ...(paid
        ? []
        : [
            '',
            `To confirm your appointment, please complete the session fee of ${formatInr(b.amount)}.`,
          ]),
      '',
      b.mode === 'in_person'
        ? 'Please arrive five minutes early. If you need to reschedule, reply to this email at least 5 hours before your session.'
        : 'Please join from a private, quiet space. If you need to reschedule, reply to this email at least 5 hours before your session.',
      '',
      'Warm regards,',
      'Room to Breathe',
    ];
    return `mailto:${b.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
  }

  private intake(emergencyName: string, emergencyPhone: string): Intake | undefined {
    const c = this.consentOnFile();
    const earlier = this.earlierConsent();
    const name = emergencyName.trim() || earlier?.emergencyName || '';
    const phone = emergencyPhone.trim() || earlier?.emergencyPhone || '';
    if (!c && !name && !phone) return this.booking?.intake;
    return {
      emergencyName: name,
      emergencyPhone: phone,
      guardianConsent: c?.guardian ?? false,
      consentAt: c?.at ?? '',
      consentVersion: c?.version ?? '',
      consentBy: c?.by ?? '',
    };
  }

  private placeLines(): string[] {
    const p = this.store.settings()?.inPerson;
    if (!p) return [];
    return [
      `Where: ${p.address || p.location} (in person)`,
      ...(p.mapUrl ? [`Map: ${p.mapUrl}`] : []),
    ];
  }

  whatsapp(): string {
    const b = this.booking!;
    const text = `Hello ${b.name.split(' ')[0]}, this is Room to Breathe about your ${this.names.serviceName(b.service)} session on ${fmtDate(b.date)} at ${fmtTime(b.time)} IST (ref ${b.id}).`;
    return `https://wa.me/91${tenDigits(b.phone)}?text=${encodeURIComponent(text)}`;
  }
}
