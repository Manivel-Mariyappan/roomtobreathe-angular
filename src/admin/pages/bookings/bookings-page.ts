import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { NgSelectComponent } from '@ng-select/ng-select';
import { NgbOffcanvas } from '@ng-bootstrap/ng-bootstrap';
import { AgGridAngular } from 'ag-grid-angular';
import { ColDef, ICellRendererParams } from 'ag-grid-community';
import { DataStore } from '../../../app/core/data-store';
import { fmtTime, todayIST } from '../../../app/core/availability';
import { BookingRecord, BookingStatus } from '../../../app/data/models';
import { AdminAlerts } from '../../core/alerts.service';
import { downloadCsv } from '../../core/csv';
import { BOOKING_STATUS, BOOKING_STATUS_KEYS, PAYMENT_STATUS, formatInr } from '../../core/labels';
import { Lookups } from '../../core/lookups';
import { Access } from '../../core/access';
import {
  adminGridTheme,
  badge,
  formatDate,
  formatDateTime,
  nameWithInitial,
  pinRightOnWideScreens,
  rowButtons,
} from '../../shared/grid';
import { UiOnlyNote } from '../../shared/ui-only-note';
import { BookingForm } from './booking-form';

type When = 'upcoming' | 'past' | 'all';

@Component({
  selector: 'app-bookings-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AgGridAngular, FormsModule, NgSelectComponent, UiOnlyNote],
  templateUrl: './bookings-page.html',
})
export class BookingsPage {
  private readonly store = inject(DataStore);
  private readonly offcanvas = inject(NgbOffcanvas);
  private readonly alerts = inject(AdminAlerts);
  private readonly router = inject(Router);
  private readonly names = inject(Lookups);
  readonly access = inject(Access);
  readonly therapists = this.access.therapists;
  readonly therapistId = signal('');

  // ?status= and ?id= (from the dashboard)
  readonly id = input<string>();
  readonly statusParam = input<string>(undefined, { alias: 'status' });

  readonly theme = adminGridTheme;
  readonly statuses = BOOKING_STATUS_KEYS;
  readonly label = BOOKING_STATUS;
  readonly search = signal('');
  readonly status = signal<BookingStatus | null>(null);
  readonly when = signal<When>('upcoming');
  readonly getRowId = (p: { data: BookingRecord }) => p.data.id;
  readonly today = todayIST();

  readonly demoCount = computed(() => this.access.bookings().filter((b) => b.demo).length);

  private readonly inRange = computed(() => {
    const w = this.when(),
      t = this.today;
    return this.access
      .bookings()
      .filter((b) => w === 'all' || (w === 'upcoming' ? b.date >= t : b.date < t))
      .filter((b) => !this.therapistId() || b.therapistId === this.therapistId());
  });
  readonly rows = computed(() =>
    this.inRange().filter((b) => !this.status() || b.status === this.status()),
  );
  readonly counts = computed(() => {
    const c = Object.fromEntries(this.statuses.map((s) => [s, 0])) as Record<BookingStatus, number>;
    for (const b of this.inRange()) c[b.status]++;
    return c;
  });

  readonly columns: ColDef<BookingRecord>[] = [
    { headerName: 'Ref', field: 'id', width: 120, pinned: 'left' },
    {
      headerName: 'Session (IST)',
      colId: 'session',
      valueGetter: (p) => (p.data ? `${p.data.date} ${p.data.time}` : ''),
      valueFormatter: (p) => (p.data ? `${formatDate(p.data.date)}, ${fmtTime(p.data.time)}` : ''),
      width: 185,
      sort: 'asc',
    },
    {
      headerName: 'Client',
      field: 'name',
      flex: 1,
      minWidth: 190,
      cellRenderer: (p: ICellRendererParams<BookingRecord>) =>
        p.data ? nameWithInitial(p.data.name, p.data.firstSession ? 'First session' : '') : '',
    },
    { headerName: 'Phone', field: 'phone', width: 135 },
    {
      headerName: 'Service',
      valueGetter: (p) => this.names.serviceName(p.data?.service ?? ''),
      flex: 1,
      minWidth: 160,
    },
    {
      headerName: 'Therapist',
      valueGetter: (p) => this.names.therapistName(p.data?.therapistId ?? ''),
      width: 170,
    },
    {
      headerName: 'Format',
      valueGetter: (p) => (p.data ? this.names.modeName(p.data.mode) : ''),
      width: 120,
    },
    {
      headerName: 'Amount',
      field: 'amount',
      valueFormatter: (p) => formatInr(p.value as number),
      width: 110,
      type: 'rightAligned',
    },
    { headerName: 'Status', field: 'status', width: 155, cellRenderer: badge(BOOKING_STATUS) },
    {
      headerName: 'Payment',
      valueGetter: (p) => p.data?.payment.status,
      width: 115,
      cellRenderer: badge(PAYMENT_STATUS),
    },
    { headerName: 'Payment ref', valueGetter: (p) => p.data?.payment.reference, width: 170 },
    {
      headerName: 'Source',
      field: 'source',
      width: 105,
      valueFormatter: (p) => (p.value === 'admin' ? 'Admin' : 'Website'),
    },
    {
      headerName: 'Booked',
      field: 'createdAt',
      valueFormatter: (p) => formatDateTime(p.value as string),
      width: 180,
    },
    {
      headerName: 'Actions',
      colId: 'actions',
      width: 150,
      sortable: false,
      filter: false,
      pinned: pinRightOnWideScreens(),
      cellRenderer: rowButtons<BookingRecord>((b) => [
        ...(b.status === 'confirmed' && b.date <= this.today
          ? [
              {
                label: 'Done',
                className: 'btn-outline-success',
                onClick: (x: BookingRecord) => void this.complete(x),
              },
            ]
          : []),
        {
          label: 'Open',
          className: 'btn-outline-primary',
          onClick: (x: BookingRecord) => this.open(x),
        },
      ]),
    },
  ];

  constructor() {
    effect(() => {
      const s = this.statusParam(),
        id = this.id();
      untracked(() => {
        if (s && s in BOOKING_STATUS) {
          this.status.set(s as BookingStatus);
          this.when.set('all');
        }
        const b = id ? this.access.bookings().find((x) => x.id === id) : undefined;
        if (b) {
          this.when.set('all');
          this.open(b);
        }
      });
    });
  }

  open(booking: BookingRecord | null): void {
    const ref = this.offcanvas.open(BookingForm, {
      position: 'end',
      panelClass: 'rtb-offcanvas-xl',
      backdrop: 'static',
      ariaLabelledBy: 'booking-form-title',
    });
    (ref.componentInstance as BookingForm).booking = booking;
    // drop ?id= so closing and reopening the page doesn't reopen the form
    if (this.id())
      void ref.result
        .finally(() =>
          this.router.navigate([], {
            queryParams: { id: null },
            queryParamsHandling: 'merge',
            replaceUrl: true,
          }),
        )
        .catch(() => undefined);
  }

  async complete(b: BookingRecord): Promise<void> {
    if (
      !(await this.alerts.confirm(
        'Mark this session as completed?',
        `${b.name} · ${formatDate(b.date)}, ${fmtTime(b.time)}`,
        'Yes, completed',
      ))
    )
      return;
    await this.store.updateBooking(b.id, { status: 'completed' });
    void this.alerts.toast('Session marked as completed');
  }

  exportCsv(): void {
    downloadCsv(
      'room-to-breathe-bookings.csv',
      this.rows().map((b) => ({
        Ref: b.id,
        'Session date': b.date,
        'Time (IST)': b.time,
        Service: this.names.serviceName(b.service),
        Therapist: this.names.therapistName(b.therapistId),
        Format: this.names.modeName(b.mode),
        Minutes: b.minutes,
        'Amount (INR)': b.amount,
        Status: BOOKING_STATUS[b.status].label,
        Payment: PAYMENT_STATUS[b.payment.status].label,
        'Payment method': b.payment.method,
        'Payment ref': b.payment.reference,
        Client: b.name,
        Email: b.email,
        Phone: b.phone,
        'First session': b.firstSession ? 'Yes' : 'No',
        'Session for': b.sessionFor,
        'Video link': b.meetingLink,
        Source: b.source,
        Booked: b.createdAt,
      })),
    );
  }

  async deleteDemo(): Promise<void> {
    const n = this.demoCount();
    if (
      !(await this.alerts.confirmDelete(
        `Delete ${n} demo bookings?`,
        'Only the sample bookings are removed. Real bookings stay.',
      ))
    )
      return;
    for (const b of this.access.bookings().filter((x) => x.demo))
      await this.store.deleteBooking(b.id);
    void this.alerts.toast('Demo bookings deleted');
  }
}
