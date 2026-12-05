import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NgbOffcanvas } from '@ng-bootstrap/ng-bootstrap';
import { AgGridAngular } from 'ag-grid-angular';
import { ColDef, ICellRendererParams } from 'ag-grid-community';
import { DataStore } from '../../../app/core/data-store';
import { todayIST } from '../../../app/core/availability';
import { Service } from '../../../app/data/models';
import { AdminAlerts } from '../../core/alerts.service';
import { formatInr } from '../../core/labels';
import { Lookups } from '../../core/lookups';
import {
  adminGridTheme,
  badge,
  nameWithInitial,
  pinRightOnWideScreens,
  rowButtons,
} from '../../shared/grid';
import { UiOnlyNote } from '../../shared/ui-only-note';
import { ServiceForm } from './service-form';

const SHOWN_BADGE = {
  Shown: { label: 'On website', color: 'success' },
  Hidden: { label: 'Hidden', color: 'secondary' },
};

@Component({
  selector: 'app-services-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AgGridAngular, UiOnlyNote],
  template: `
    <admin-ui-only-note api="/api/services" />
    <div class="card border-0 shadow-sm">
      <div class="card-header bg-white d-flex flex-wrap align-items-center gap-3 py-3">
        <input
          type="search"
          class="form-control form-control-sm"
          style="max-width: 300px"
          placeholder="Search services"
          aria-label="Search services"
          (input)="search.set($any($event.target).value)"
        />
        <div class="form-check form-switch mb-0">
          <input
            class="form-check-input"
            type="checkbox"
            role="switch"
            id="s-all"
            [checked]="showAll()"
            (change)="showAll.set($any($event.target).checked)"
          />
          <label class="form-check-label small" for="s-all">Show hidden services</label>
        </div>
        <button type="button" class="btn btn-sm btn-primary ms-auto" (click)="open(null)">
          + Add service
        </button>
      </div>
      <ag-grid-angular
        style="display: block; height: calc(100vh - 280px); min-height: 300px"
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
        [rowClassRules]="{ 'row-deleted': isHidden }"
        [quickFilterText]="search()"
        [rowHeight]="54"
      />
    </div>
    <p class="small text-body-secondary mt-2">
      These are the cards on the home page and the booking page, in this order. Fees and lengths
      apply to new bookings; existing bookings keep what was agreed.
    </p>
  `,
})
export class ServicesPage {
  private readonly store = inject(DataStore);
  private readonly offcanvas = inject(NgbOffcanvas);
  private readonly alerts = inject(AdminAlerts);
  private readonly names = inject(Lookups);

  readonly theme = adminGridTheme;
  readonly search = signal('');
  readonly showAll = signal(true);
  readonly getRowId = (p: { data: Service }) => p.data.slug;
  readonly isHidden = (p: { data?: Service }) => !!p.data && !p.data.active;

  readonly rows = computed(() => this.store.services().filter((s) => this.showAll() || s.active));

  readonly columns: ColDef<Service>[] = [
    { headerName: '#', field: 'order', width: 70, sort: 'asc' },
    {
      headerName: 'Service',
      field: 'name',
      flex: 1.3,
      minWidth: 220,
      cellRenderer: (p: ICellRendererParams<Service>) =>
        p.data ? nameWithInitial(p.data.name, p.data.badge || p.data.slug) : '',
    },
    {
      headerName: 'Fee',
      field: 'price',
      width: 105,
      type: 'rightAligned',
      valueFormatter: (p) => formatInr(p.value as number),
    },
    {
      headerName: 'Length',
      field: 'minutes',
      width: 100,
      valueFormatter: (p) => `${p.value} min`,
    },
    {
      headerName: 'Format',
      valueGetter: (p) => p.data?.modes.map((m) => this.names.modeName(m)).join(', '),
      width: 190,
    },
    {
      headerName: 'Therapists',
      valueGetter: (p) =>
        this.store.therapists().filter((t) => t.active && t.services.includes(p.data?.slug ?? ''))
          .length,
      width: 115,
      type: 'rightAligned',
    },
    {
      headerName: 'Featured',
      field: 'featured',
      width: 105,
      valueFormatter: (p) => (p.value ? 'Yes' : ''),
    },
    {
      headerName: 'Status',
      colId: 'status',
      width: 125,
      valueGetter: (p) => (p.data?.active ? 'Shown' : 'Hidden'),
      cellRenderer: badge(SHOWN_BADGE),
    },
    {
      headerName: 'Actions',
      colId: 'actions',
      width: 160,
      sortable: false,
      filter: false,
      pinned: pinRightOnWideScreens(),
      cellRenderer: rowButtons<Service>((s) => [
        { label: 'Edit', className: 'btn-outline-primary', onClick: (x) => this.open(x) },
        s.active
          ? { label: 'Hide', className: 'btn-outline-danger', onClick: (x) => void this.hide(x) }
          : { label: 'Show', className: 'btn-outline-success', onClick: (x) => void this.show(x) },
      ]),
    },
  ];

  open(service: Service | null): void {
    const ref = this.offcanvas.open(ServiceForm, {
      position: 'end',
      panelClass: 'rtb-offcanvas-xl',
      backdrop: 'static',
      ariaLabelledBy: 'service-form-title',
    });
    (ref.componentInstance as ServiceForm).service = service;
  }

  async hide(s: Service): Promise<void> {
    if (this.store.services().filter((x) => x.active && x.slug !== s.slug).length === 0) {
      void this.alerts.error('Unable to hide', 'At least one service must stay on the website.');
      return;
    }
    const upcoming = this.store
      .bookings()
      .filter(
        (b) =>
          b.service === s.slug &&
          b.date >= todayIST() &&
          (b.status === 'confirmed' || b.status === 'pending_payment'),
      ).length;
    if (
      !(await this.alerts.confirm(
        `Hide ${s.name}?`,
        `It is taken off the website and can no longer be booked.${upcoming ? ` ${upcoming} upcoming booking(s) are kept.` : ''} You can show it again at any time.`,
        'Yes, hide',
        'warning',
      ))
    )
      return;
    await this.store.saveService({ ...s, active: false, featured: false });
    void this.alerts.toast('Service hidden');
  }

  async show(s: Service): Promise<void> {
    await this.store.saveService({ ...s, active: true });
    void this.alerts.toast('Service is back on the website');
  }
}
