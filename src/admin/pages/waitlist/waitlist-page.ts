import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NgbOffcanvas } from '@ng-bootstrap/ng-bootstrap';
import { AgGridAngular } from 'ag-grid-angular';
import { ColDef, ICellRendererParams } from 'ag-grid-community';
import { DataStore } from '../../../app/core/data-store';
import { WAIT_TIMES, WEEKDAYS, waitMatches } from '../../../app/core/growth';
import { WaitStatus, WaitlistEntry } from '../../../app/data/models';
import { Lookups } from '../../core/lookups';
import {
  adminGridTheme,
  badge,
  formatDateTime,
  nameWithInitial,
  pinRightOnWideScreens,
  rowButtons,
} from '../../shared/grid';
import { UiOnlyNote } from '../../shared/ui-only-note';
import { WAIT_STATUS, WaitlistForm } from './waitlist-form';

type Filter = 'open' | WaitStatus | 'all';

@Component({
  selector: 'app-waitlist-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AgGridAngular, UiOnlyNote],
  template: `
    <admin-ui-only-note api="/api/waitlist" />
    @if (ready().length) {
      <div class="alert alert-success d-flex flex-wrap align-items-center gap-2 py-2">
        <strong>{{ ready().length }}</strong>
        {{ ready().length === 1 ? 'person on the waitlist has' : 'people on the waitlist have' }}
        a matching open time.
        <button type="button" class="btn btn-sm btn-success ms-auto" (click)="filter.set('open')">
          Show them
        </button>
      </div>
    }
    <div class="card border-0 shadow-sm">
      <div class="card-header bg-white d-flex flex-wrap align-items-center gap-2 py-3">
        <div class="btn-group btn-group-sm" role="group" aria-label="Filter by status">
          @for (f of filters(); track f.id) {
            <button
              type="button"
              class="btn"
              [class.btn-dark]="filter() === f.id"
              [class.btn-outline-secondary]="filter() !== f.id"
              (click)="filter.set(f.id)"
            >
              {{ f.label }}
              <span class="badge text-bg-light ms-1">{{ f.count }}</span>
            </button>
          }
        </div>
        <input
          type="search"
          class="form-control form-control-sm"
          style="max-width: 260px"
          placeholder="Search by name, phone or notes"
          aria-label="Search the waitlist"
          (input)="search.set($any($event.target).value)"
        />
        <button type="button" class="btn btn-sm btn-primary ms-auto" (click)="open(null)">
          + Add to waitlist
        </button>
      </div>
      <ag-grid-angular
        style="display: block; height: calc(100vh - 300px); min-height: 320px"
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
        [rowHeight]="54"
        (rowDoubleClicked)="open($event.data!)"
      />
    </div>
    <p class="small text-body-secondary mt-2">
      People join from the booking page when no time suits them, or the front desk adds them. Open
      an entry to see matching free times and offer one on WhatsApp.
    </p>
  `,
})
export class WaitlistPage {
  private readonly store = inject(DataStore);
  private readonly offcanvas = inject(NgbOffcanvas);
  private readonly names = inject(Lookups);

  readonly theme = adminGridTheme;
  readonly search = signal('');
  readonly filter = signal<Filter>('open');
  readonly getRowId = (p: { data: WaitlistEntry }) => p.data.id;

  private readonly isOpen = (w: WaitlistEntry) => w.status === 'waiting' || w.status === 'offered';

  // how many open times suit each person still waiting
  readonly matchCount = computed(() => {
    const s = this.store.settings();
    const counts = new Map<string, number>();
    if (!s) return counts;
    for (const w of this.store.waitlist().filter(this.isOpen)) {
      const minutes = this.store.services().find((x) => x.slug === w.service)?.minutes ?? 60;
      counts.set(
        w.id,
        waitMatches(w, s, this.store.therapists(), this.store.bookings(), minutes, 20).length,
      );
    }
    return counts;
  });
  readonly ready = computed(() =>
    this.store
      .waitlist()
      .filter((w) => w.status === 'waiting' && (this.matchCount().get(w.id) ?? 0) > 0),
  );

  readonly filters = computed(() => {
    const all = this.store.waitlist();
    const n = (fn: (w: WaitlistEntry) => boolean) => all.filter(fn).length;
    return [
      { id: 'open' as Filter, label: 'Open', count: n(this.isOpen) },
      { id: 'booked' as Filter, label: 'Booked', count: n((w) => w.status === 'booked') },
      { id: 'closed' as Filter, label: 'Closed', count: n((w) => w.status === 'closed') },
      { id: 'all' as Filter, label: 'All', count: all.length },
    ];
  });

  readonly rows = computed(() => {
    const f = this.filter();
    const all = this.store.waitlist();
    if (f === 'all') return all;
    if (f === 'open') return all.filter(this.isOpen);
    return all.filter((w) => w.status === f);
  });

  readonly columns: ColDef<WaitlistEntry>[] = [
    {
      headerName: 'Added',
      field: 'createdAt',
      width: 175,
      sort: 'desc',
      valueFormatter: (p) => formatDateTime(p.value as string),
    },
    {
      headerName: 'Name',
      field: 'name',
      flex: 1,
      minWidth: 190,
      cellRenderer: (p: ICellRendererParams<WaitlistEntry>) =>
        p.data ? nameWithInitial(p.data.name, p.data.phone) : '',
      getQuickFilterText: (p) => `${p.data.name} ${p.data.phone} ${p.data.email} ${p.data.notes}`,
    },
    {
      headerName: 'Wants',
      flex: 1.2,
      minWidth: 220,
      valueGetter: (p) => {
        const w = p.data;
        if (!w) return '';
        const who = w.therapistId ? this.names.therapistName(w.therapistId) : 'anyone';
        return `${this.names.serviceName(w.service)} · ${this.names.modeName(w.mode)} · ${who}`;
      },
    },
    {
      headerName: 'When',
      flex: 1,
      minWidth: 180,
      valueGetter: (p) => {
        const w = p.data;
        if (!w) return '';
        const days = w.days.length
          ? WEEKDAYS.filter((d) => w.days.includes(d.id))
              .map((d) => d.label)
              .join(', ')
          : 'Any day';
        const times = w.times.length
          ? WAIT_TIMES.filter((t) => w.times.includes(t.id))
              .map((t) => t.id)
              .join(', ')
          : 'any time';
        return `${days} · ${times}`;
      },
    },
    {
      headerName: 'Open times',
      width: 120,
      type: 'rightAligned',
      valueGetter: (p) =>
        p.data && this.isOpen(p.data) ? (this.matchCount().get(p.data.id) ?? 0) : '',
    },
    {
      headerName: 'Status',
      field: 'status',
      width: 135,
      cellRenderer: badge(WAIT_STATUS),
    },
    {
      headerName: 'Actions',
      colId: 'actions',
      width: 100,
      sortable: false,
      filter: false,
      pinned: pinRightOnWideScreens(),
      cellRenderer: rowButtons<WaitlistEntry>(() => [
        { label: 'Open', className: 'btn-outline-primary', onClick: (x) => this.open(x) },
      ]),
    },
  ];

  open(entry: WaitlistEntry | null): void {
    const ref = this.offcanvas.open(WaitlistForm, {
      position: 'end',
      panelClass: 'rtb-offcanvas-xl',
      backdrop: 'static',
      ariaLabelledBy: 'waitlist-form-title',
    });
    (ref.componentInstance as WaitlistForm).entry = entry;
  }
}
