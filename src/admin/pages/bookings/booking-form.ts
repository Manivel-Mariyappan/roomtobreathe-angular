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
import { DAY_KEYS, fmtDate, fmtTime, occupies, todayIST } from '../../../app/core/availability';
import { BookingRecord, BookingStatus, PaymentStatus, SessionMode } from '../../../app/data/models';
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
    return this.store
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
    const hold = this.store.settings()?.availability.holdMinutes ?? 15;
    const taken = new Map(
      this.store
        .bookings()
        .filter(
          (b) =>
            b.therapistId === t.id &&
            b.date === iso &&
            b.id !== this.booking?.id &&
            occupies(b, hold),
        )
        .map((b) => [b.time, b.name]),
    );
    return list.map((t) => ({
      id: t,
      label: taken.has(t) ? `${fmtTime(t)} · booked (${taken.get(t)})` : fmtTime(t),
      disabled: taken.has(t),
    }));
  });

  readonly price = computed(() => this.service()?.price ?? 0);
  readonly isPaid = computed(() => this.value().paymentStatus !== 'unpaid');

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
        `${this.therapist()?.name} already has ${fmtTime(v.time!)} on ${fmtDate(date)} booked. Choose another time.`,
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
