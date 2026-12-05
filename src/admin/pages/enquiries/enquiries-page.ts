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
import { Router } from '@angular/router';
import { NgbOffcanvas } from '@ng-bootstrap/ng-bootstrap';
import { AgGridAngular } from 'ag-grid-angular';
import { ColDef, ICellRendererParams } from 'ag-grid-community';
import { DataStore } from '../../../app/core/data-store';
import { todayIST } from '../../../app/core/availability';
import { Enquiry, EnquiryStatus } from '../../../app/data/models';
import { ENQUIRY_STATUS, channelName } from '../../core/labels';
import { EnquiryAdd } from './enquiry-add';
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
import { EnquiryView } from './enquiry-view';

@Component({
  selector: 'app-enquiries-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AgGridAngular, UiOnlyNote],
  template: `
    <admin-ui-only-note api="/api/enquiries" />
    <div class="d-flex flex-wrap gap-2 mb-3" role="group" aria-label="Filter by status">
      <button
        type="button"
        class="btn btn-sm"
        [class]="status() ? 'btn-outline-secondary' : 'btn-dark'"
        (click)="status.set(null)"
      >
        Inbox
      </button>
      @for (s of statuses; track s) {
        <button
          type="button"
          class="btn btn-sm"
          [class]="status() === s ? 'btn-dark' : 'btn-outline-secondary'"
          (click)="status.set(s)"
        >
          {{ label[s].label }} <span class="badge text-bg-light ms-1">{{ counts()[s] }}</span>
        </button>
      }
    </div>
    <div class="card border-0 shadow-sm">
      <div class="card-header bg-white d-flex flex-wrap align-items-center gap-2 py-3">
        <input
          type="search"
          class="form-control form-control-sm"
          style="max-width: 300px"
          placeholder="Search by name, email, subject or message"
          aria-label="Search enquiries"
          (input)="search.set($any($event.target).value)"
        />
        <button type="button" class="btn btn-sm btn-primary ms-auto" (click)="add()">
          + Add enquiry
        </button>
      </div>
      <ag-grid-angular
        style="display: block; height: calc(100vh - 300px); min-height: 360px"
        [theme]="theme"
        [rowData]="rows()"
        [columnDefs]="columns"
        [defaultColDef]="{
          sortable: true,
          filter: true,
          resizable: true,
          suppressHeaderMenuButton: true,
        }"
        [getRowId]="getRowId"
        [quickFilterText]="search()"
        [rowHeight]="50"
        [pagination]="true"
        [paginationPageSize]="25"
        [paginationPageSizeSelector]="[25, 50, 100]"
      />
    </div>
    <p class="small text-body-secondary mt-2">
      Messages sent from the website's contact form. Inbox shows new and replied messages; archived
      ones are under Archived.
    </p>
  `,
})
export class EnquiriesPage {
  private readonly store = inject(DataStore);
  private readonly offcanvas = inject(NgbOffcanvas);
  private readonly router = inject(Router);
  // ?id= from the dashboard
  readonly id = input<string>();

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => {
        const e = id ? this.store.enquiries().find((x) => x.id === id) : undefined;
        if (e) this.open(e);
      });
    });
  }

  readonly theme = adminGridTheme;
  readonly statuses = Object.keys(ENQUIRY_STATUS) as EnquiryStatus[];
  readonly label = ENQUIRY_STATUS;
  readonly status = signal<EnquiryStatus | null>(null);
  readonly search = signal('');
  readonly getRowId = (p: { data: Enquiry }) => p.data.id;

  readonly rows = computed(() =>
    this.store
      .enquiries()
      .filter((e) => (this.status() ? e.status === this.status() : e.status !== 'archived')),
  );
  readonly counts = computed(() => {
    const c = { new: 0, replied: 0, archived: 0 } as Record<EnquiryStatus, number>;
    for (const e of this.store.enquiries()) c[e.status]++;
    return c;
  });

  readonly columns: ColDef<Enquiry>[] = [
    {
      headerName: 'Received',
      field: 'createdAt',
      valueFormatter: (p) => formatDateTime(p.value as string),
      width: 185,
      sort: 'desc',
    },
    {
      headerName: 'Name',
      field: 'name',
      flex: 1,
      minWidth: 180,
      cellRenderer: (p: ICellRendererParams<Enquiry>) =>
        p.data ? nameWithInitial(p.data.name) : '',
    },
    {
      headerName: 'Via',
      field: 'channel',
      width: 120,
      valueFormatter: (p) => channelName((p.value as string) || 'website'),
    },
    {
      headerName: 'Subject',
      field: 'subject',
      flex: 1.2,
      minWidth: 200,
      cellRenderer: (p: ICellRendererParams<Enquiry>) => {
        const span = document.createElement('span');
        if (p.data?.safety) {
          const flag = document.createElement('span');
          flag.className = 'badge text-bg-danger me-2';
          flag.textContent = 'Safety';
          flag.title = 'Mentioned thoughts of self-harm on the assessment';
          span.append(flag);
        }
        span.append(p.data?.subject ?? '');
        return span;
      },
    },
    { headerName: 'Message', field: 'message', flex: 1.5, minWidth: 220, tooltipField: 'message' },
    { headerName: 'Email', field: 'email', width: 210 },
    { headerName: 'Phone', field: 'phone', width: 130 },
    { headerName: 'Reply by', field: 'replyBy', width: 105 },
    {
      headerName: 'Follow up',
      field: 'followUp',
      width: 130,
      valueFormatter: (p) => (p.value ? formatDate(p.value as string) : ''),
      cellClass: (p) =>
        p.value && (p.value as string) <= todayIST() ? 'text-danger fw-semibold' : '',
    },
    {
      headerName: 'Comments',
      valueGetter: (p) => p.data?.comments?.length ?? 0,
      width: 115,
      type: 'rightAligned',
    },
    {
      headerName: 'Booked',
      field: 'bookingId',
      width: 120,
      valueFormatter: (p) => (p.value as string) || '',
    },
    { headerName: 'Status', field: 'status', width: 115, cellRenderer: badge(ENQUIRY_STATUS) },
    {
      headerName: 'Actions',
      colId: 'actions',
      width: 100,
      sortable: false,
      filter: false,
      pinned: pinRightOnWideScreens(),
      cellRenderer: rowButtons<Enquiry>(() => [
        { label: 'Open', className: 'btn-outline-primary', onClick: (e) => this.open(e) },
      ]),
    },
  ];

  // WhatsApp messages, calls and walk-ins that didn't come through the website
  add(): void {
    const ref = this.offcanvas.open(EnquiryAdd, {
      position: 'end',
      panelClass: 'rtb-offcanvas-lg',
      backdrop: 'static',
      ariaLabelledBy: 'enquiry-add-title',
    });
    void ref.result.then((e: Enquiry) => e && this.open(e)).catch(() => undefined);
  }

  open(enquiry: Enquiry): void {
    const ref = this.offcanvas.open(EnquiryView, {
      position: 'end',
      panelClass: 'rtb-offcanvas-xl',
      ariaLabelledBy: 'enquiry-title',
    });
    (ref.componentInstance as EnquiryView).enquiry = enquiry;
    // drop ?id= so the panel doesn't reopen on the next visit to the page
    if (this.id())
      void ref.result
        .finally(() => this.router.navigate([], { queryParams: { id: null }, replaceUrl: true }))
        .catch(() => undefined);
  }
}
