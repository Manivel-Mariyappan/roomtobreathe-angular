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
import { NgbActiveOffcanvas, NgbDateStruct, NgbInputDatepicker } from '@ng-bootstrap/ng-bootstrap';
import { NgSelectComponent } from '@ng-select/ng-select';
import { DataStore } from '../../../app/core/data-store';
import { DAY_KEYS, fmtDate, fmtTime, occupies, todayIST } from '../../../app/core/availability';
import { SERVICES } from '../../../app/data/content';
import { BookingRecord, BookingStatus, PaymentStatus } from '../../../app/data/models';
import { AdminAlerts } from '../../core/alerts.service';
import {
  BOOKING_STATUS,
  BOOKING_STATUS_KEYS,
  PAYMENT_METHODS,
  PAYMENT_STATUS,
  SESSION_FOR,
  formatInr,
  serviceName,
  tenDigits,
} from '../../core/labels';
import { fromStruct, toStruct } from '../../core/ngb-dates';
import { NumbersOnlyDirective } from '../../core/numbers-only.directive';
import { AdminCard } from '../../shared/admin-card';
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
    NgbInputDatepicker,
    NumbersOnlyDirective,
    AdminCard,
  ],
  templateUrl: './booking-form.html',
  host: { class: 'd-flex flex-column h-100' },
})
export class BookingForm implements OnInit {
  private readonly store = inject(DataStore);
  private readonly fb = inject(FormBuilder);
  private readonly alerts = inject(AdminAlerts);
  readonly offcanvas = inject(NgbActiveOffcanvas);
  readonly formatInr = formatInr;
  readonly formatDateTime = formatDateTime;

  // null when adding
  booking: BookingRecord | null = null;

  readonly submitted = signal(false);
  readonly services = SERVICES.map((s) => ({
    id: s.slug,
    label: `${s.name} · ${s.duration} · ${formatInr(s.price)}`,
  }));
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
  });

  private readonly value = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });

  readonly dateIso = computed(() => fromStruct(this.value().date));
  readonly blocked = computed(
    () => this.store.settings()?.blocked.find((b) => b.date === this.dateIso()) ?? null,
  );

  // weekly times for the chosen day, with booked ones disabled
  readonly times = computed(() => {
    const iso = this.dateIso();
    if (!iso) return [];
    const weekly =
      this.store.settings()?.availability.weekly[
        DAY_KEYS[new Date(iso + 'T00:00:00Z').getUTCDay()]
      ] ?? [];
    const base = weekly.length ? weekly : ALL_TIMES;
    const list = [
      ...new Set([...base, ...(this.booking?.date === iso ? [this.booking.time] : [])]),
    ].sort();
    const hold = this.store.settings()?.availability.holdMinutes ?? 15;
    const taken = new Map(
      this.store
        .bookings()
        .filter((b) => b.date === iso && b.id !== this.booking?.id && occupies(b, hold))
        .map((b) => [b.time, b.name]),
    );
    return list.map((t) => ({
      id: t,
      label: taken.has(t) ? `${fmtTime(t)} · booked (${taken.get(t)})` : fmtTime(t),
      disabled: taken.has(t),
    }));
  });

  readonly price = computed(
    () => SERVICES.find((s) => s.slug === this.value().service)?.price ?? 0,
  );
  readonly isPaid = computed(() => this.value().paymentStatus !== 'unpaid');

  // greys out blocked days in the calendar
  readonly markBlocked = (d: NgbDateStruct) =>
    !!this.store.settings()?.blocked.some((b) => b.date === fromStruct(d));

  ngOnInit(): void {
    const b = this.booking;
    if (b) {
      this.form.patchValue({
        service: b.service,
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
      });
    } else {
      this.form.patchValue({ date: toStruct(todayIST()) });
    }
    // a new service sets the default fee; the time must be picked again for a new date
    this.form.controls.service.valueChanges.subscribe((slug) => {
      const s = SERVICES.find((x) => x.slug === slug);
      if (s) this.form.controls.amount.setValue(s.price);
    });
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
        'Service, date, time, client name, a valid email and a valid 10-digit mobile number are required. A paid booking needs a payment method, and the video link must start with https://.',
      );
      return;
    }
    const v = this.form.getRawValue();
    const date = fromStruct(v.date);
    const s = SERVICES.find((x) => x.slug === v.service)!;
    if (this.times().find((t) => t.id === v.time)?.disabled) {
      void this.alerts.error(
        'Time not available',
        `${fmtTime(v.time!)} on ${fmtDate(date)} is already booked. Choose another time.`,
      );
      return;
    }
    if (
      this.blocked() &&
      !(await this.alerts.confirm(
        'This date is blocked',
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
      meetingLink: v.meetingLink.trim(),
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
      `Session: ${serviceName(b.service)} (${b.minutes} minutes)`,
      `Date and time: ${fmtDate(b.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, ${fmtTime(b.time)} IST`,
      `Booking reference: ${b.id}`,
      ...(b.meetingLink ? [`Video link: ${b.meetingLink}`] : []),
      ...(paid
        ? []
        : [
            '',
            `To confirm your appointment, please complete the session fee of ${formatInr(b.amount)}.`,
          ]),
      '',
      'Please join from a private, quiet space. If you need to reschedule, reply to this email at least 5 hours before your session.',
      '',
      'Warm regards,',
      'Room to Breathe',
    ];
    return `mailto:${b.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
  }

  whatsapp(): string {
    const b = this.booking!;
    const text = `Hello ${b.name.split(' ')[0]}, this is Room to Breathe about your ${serviceName(b.service)} session on ${fmtDate(b.date)} at ${fmtTime(b.time)} IST (ref ${b.id}).`;
    return `https://wa.me/91${tenDigits(b.phone)}?text=${encodeURIComponent(text)}`;
  }
}
