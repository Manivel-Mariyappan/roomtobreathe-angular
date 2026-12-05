import { ChangeDetectionStrategy, Component, Type, computed, inject, signal } from '@angular/core';
import { NgbOffcanvas } from '@ng-bootstrap/ng-bootstrap';
import { AgGridAngular } from 'ag-grid-angular';
import { ColDef, ICellRendererParams } from 'ag-grid-community';
import { DataStore } from '../../../app/core/data-store';
import { todayIST } from '../../../app/core/availability';
import { codeUses, creditsUsed, packageState } from '../../../app/core/growth';
import { ClientPackage, DiscountCode, SessionPackage } from '../../../app/data/models';
import { Access } from '../../core/access';
import { AdminAlerts } from '../../core/alerts.service';
import { formatInr } from '../../core/labels';
import { Lookups } from '../../core/lookups';
import {
  adminGridTheme,
  badge,
  formatDate,
  nameWithInitial,
  pinRightOnWideScreens,
  rowButtons,
} from '../../shared/grid';
import { UiOnlyNote } from '../../shared/ui-only-note';
import { ClientPackageForm } from './client-package-form';
import { DiscountForm } from './discount-form';
import { PackageForm } from './package-form';

type Tab = 'sold' | 'packages' | 'codes';

const PACKAGE_STATE = {
  active: { label: 'Active', color: 'success' },
  unpaid: { label: 'Not paid', color: 'warning' },
  used: { label: 'All used', color: 'dark' },
  expired: { label: 'Expired', color: 'secondary' },
};
const CODE_STATE = {
  live: { label: 'Live', color: 'success' },
  scheduled: { label: 'Not started', color: 'info' },
  ended: { label: 'Ended', color: 'secondary' },
  full: { label: 'Fully used', color: 'dark' },
  off: { label: 'Off', color: 'secondary' },
};

@Component({
  selector: 'app-offers-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AgGridAngular, UiOnlyNote],
  template: `
    <admin-ui-only-note api="/api/packages, /api/discounts" />
    <div class="row g-3 mb-3">
      @for (k of kpis(); track k.label) {
        <div class="col-6 col-lg-3">
          <div class="card border-0 shadow-sm h-100">
            <div class="card-body">
              <div class="small text-body-secondary">{{ k.label }}</div>
              <div class="fs-4 fw-semibold">{{ k.value }}</div>
              <div class="small text-body-secondary">{{ k.sub }}</div>
            </div>
          </div>
        </div>
      }
    </div>
    <div class="card border-0 shadow-sm">
      <div class="card-header bg-white d-flex flex-wrap align-items-center gap-2 py-3">
        <div class="btn-group btn-group-sm" role="group" aria-label="Show">
          @for (t of tabs; track t.id) {
            <button
              type="button"
              class="btn"
              [class.btn-dark]="tab() === t.id"
              [class.btn-outline-secondary]="tab() !== t.id"
              (click)="tab.set(t.id)"
            >
              {{ t.label }}
            </button>
          }
        </div>
        <input
          type="search"
          class="form-control form-control-sm"
          style="max-width: 260px"
          placeholder="Search"
          aria-label="Search"
          (input)="search.set($any($event.target).value)"
        />
        @switch (tab()) {
          @case ('sold') {
            <button type="button" class="btn btn-sm btn-primary ms-auto" (click)="sell(null)">
              + Sell a package
            </button>
          }
          @case ('packages') {
            @if (owner()) {
              <button
                type="button"
                class="btn btn-sm btn-primary ms-auto"
                (click)="editPackage(null)"
              >
                + New package
              </button>
            }
          }
          @case ('codes') {
            @if (owner()) {
              <button type="button" class="btn btn-sm btn-primary ms-auto" (click)="editCode(null)">
                + New code
              </button>
            }
          }
        }
      </div>
      @switch (tab()) {
        @case ('sold') {
          <ag-grid-angular
            style="display: block; height: calc(100vh - 380px); min-height: 320px"
            [theme]="theme"
            [rowData]="store.clientPackages()"
            [columnDefs]="soldColumns"
            [defaultColDef]="defaultCol"
            [getRowId]="soldId"
            [quickFilterText]="search()"
            [rowHeight]="54"
            (rowDoubleClicked)="sell($event.data!)"
          />
        }
        @case ('packages') {
          <ag-grid-angular
            style="display: block; height: calc(100vh - 380px); min-height: 320px"
            [theme]="theme"
            [rowData]="store.packages()"
            [columnDefs]="packageColumns"
            [defaultColDef]="defaultCol"
            [getRowId]="packageId"
            [quickFilterText]="search()"
            [rowHeight]="54"
          />
        }
        @case ('codes') {
          <ag-grid-angular
            style="display: block; height: calc(100vh - 380px); min-height: 320px"
            [theme]="theme"
            [rowData]="store.discounts()"
            [columnDefs]="codeColumns"
            [defaultColDef]="defaultCol"
            [getRowId]="codeId"
            [quickFilterText]="search()"
            [rowHeight]="54"
          />
        }
      }
    </div>
    <p class="small text-body-secondary mt-2">
      @switch (tab()) {
        @case ('sold') {
          Clients book as usual and type their package code (PKG-…) on the booking page. Each
          session booked with it uses one credit; cancelled sessions give the credit back.
        }
        @case ('packages') {
          Packages the practice sells. Paying upfront helps clients commit to a full course.
        }
        @case ('codes') {
          Codes clients type on the booking page. Use a code per partner or campaign to see what
          brings clients in.
        }
      }
    </p>
  `,
})
export class OffersPage {
  readonly store = inject(DataStore);
  private readonly offcanvas = inject(NgbOffcanvas);
  private readonly alerts = inject(AdminAlerts);
  private readonly names = inject(Lookups);
  private readonly access = inject(Access);

  readonly theme = adminGridTheme;
  readonly tabs: { id: Tab; label: string }[] = [
    { id: 'sold', label: 'Packages sold' },
    { id: 'packages', label: 'Package types' },
    { id: 'codes', label: 'Discount codes' },
  ];
  readonly tab = signal<Tab>('sold');
  readonly search = signal('');
  // the front desk sells packages; prices and codes are the owner's call
  readonly owner = this.access.isOwner;
  readonly defaultCol = {
    sortable: true,
    filter: true,
    resizable: true,
    suppressHeaderMenuButton: true,
  };
  readonly soldId = (p: { data: ClientPackage }) => p.data.id;
  readonly packageId = (p: { data: SessionPackage }) => p.data.id;
  readonly codeId = (p: { data: DiscountCode }) => p.data.code;

  readonly kpis = computed(() => {
    const bookings = this.store.bookings();
    const sold = this.store.clientPackages();
    const paid = sold.filter((p) => p.payment.status === 'paid');
    const active = sold.filter((p) => packageState(p, bookings) === 'active');
    const left = active.reduce((n, p) => n + p.sessions - creditsUsed(p, bookings), 0);
    const discounted = bookings.filter((b) => b.discount && b.status !== 'cancelled');
    return [
      {
        label: 'Package sales',
        value: formatInr(paid.reduce((n, p) => n + p.amount, 0)),
        sub: `${paid.length} paid package(s)`,
      },
      {
        label: 'Active packages',
        value: String(active.length),
        sub: `${left} session(s) still to use`,
      },
      {
        label: 'Bookings with a code',
        value: String(discounted.length),
        sub: 'excluding cancelled',
      },
      {
        label: 'Discounts given',
        value: formatInr(discounted.reduce((n, b) => n + (b.discount?.amount ?? 0), 0)),
        sub: 'total taken off fees',
      },
    ];
  });

  private codeState(d: DiscountCode): keyof typeof CODE_STATE {
    const today = todayIST();
    if (!d.active) return 'off';
    if (d.validFrom && today < d.validFrom) return 'scheduled';
    if (d.validTo && today > d.validTo) return 'ended';
    if (d.maxUses && codeUses(d.code, this.store.bookings()) >= d.maxUses) return 'full';
    return 'live';
  }

  readonly soldColumns: ColDef<ClientPackage>[] = [
    {
      headerName: 'Client',
      field: 'name',
      flex: 1.2,
      minWidth: 200,
      cellRenderer: (p: ICellRendererParams<ClientPackage>) =>
        p.data ? nameWithInitial(p.data.name, p.data.id) : '',
      getQuickFilterText: (p) => `${p.data.name} ${p.data.id} ${p.data.email} ${p.data.phone}`,
    },
    {
      headerName: 'Package',
      valueGetter: (p) => this.store.packages().find((x) => x.id === p.data?.packageId)?.name ?? '',
      flex: 1,
      minWidth: 170,
    },
    {
      headerName: 'Used',
      width: 100,
      valueGetter: (p) =>
        p.data ? `${creditsUsed(p.data, this.store.bookings())} / ${p.data.sessions}` : '',
    },
    {
      headerName: 'Paid',
      field: 'amount',
      width: 110,
      type: 'rightAligned',
      valueFormatter: (p) => formatInr(p.value as number),
    },
    {
      headerName: 'Bought',
      field: 'boughtAt',
      width: 125,
      sort: 'desc',
      valueFormatter: (p) => formatDate(p.value as string),
    },
    {
      headerName: 'Use by',
      field: 'expires',
      width: 125,
      valueFormatter: (p) => formatDate(p.value as string),
    },
    {
      headerName: 'Status',
      colId: 'state',
      width: 120,
      valueGetter: (p) => (p.data ? packageState(p.data, this.store.bookings()) : ''),
      cellRenderer: badge(PACKAGE_STATE),
    },
    {
      headerName: 'Actions',
      colId: 'actions',
      width: 100,
      sortable: false,
      filter: false,
      pinned: pinRightOnWideScreens(),
      cellRenderer: rowButtons<ClientPackage>(() => [
        { label: 'Open', className: 'btn-outline-primary', onClick: (x) => this.sell(x) },
      ]),
    },
  ];

  readonly packageColumns: ColDef<SessionPackage>[] = [
    {
      headerName: 'Package',
      field: 'name',
      flex: 1.3,
      minWidth: 220,
      cellRenderer: (p: ICellRendererParams<SessionPackage>) =>
        p.data ? nameWithInitial(p.data.name, this.names.serviceName(p.data.service)) : '',
    },
    { headerName: 'Sessions', field: 'sessions', width: 110, type: 'rightAligned' },
    {
      headerName: 'Price',
      field: 'price',
      width: 115,
      type: 'rightAligned',
      valueFormatter: (p) => formatInr(p.value as number),
    },
    {
      headerName: 'Saving',
      width: 110,
      type: 'rightAligned',
      valueGetter: (p) => {
        const svc = this.store.services().find((s) => s.slug === p.data?.service);
        if (!svc || !p.data) return '';
        return `${Math.round((1 - p.data.price / (svc.price * p.data.sessions)) * 100)}%`;
      },
    },
    {
      headerName: 'Valid for',
      field: 'validDays',
      width: 115,
      valueFormatter: (p) => `${p.value} days`,
    },
    {
      headerName: 'Sold',
      width: 90,
      type: 'rightAligned',
      valueGetter: (p) =>
        this.store.clientPackages().filter((c) => c.packageId === p.data?.id).length,
    },
    {
      headerName: 'Status',
      colId: 'status',
      width: 110,
      valueGetter: (p) => (p.data?.active ? 'on' : 'off'),
      cellRenderer: badge({
        on: { label: 'On sale', color: 'success' },
        off: { label: 'Off', color: 'secondary' },
      }),
    },
    {
      headerName: 'Actions',
      colId: 'actions',
      width: 100,
      sortable: false,
      filter: false,
      pinned: pinRightOnWideScreens(),
      cellRenderer: rowButtons<SessionPackage>(() =>
        this.owner()
          ? [
              {
                label: 'Edit',
                className: 'btn-outline-primary',
                onClick: (x) => this.editPackage(x),
              },
            ]
          : [],
      ),
    },
  ];

  readonly codeColumns: ColDef<DiscountCode>[] = [
    {
      headerName: 'Code',
      field: 'code',
      flex: 1.2,
      minWidth: 220,
      cellRenderer: (p: ICellRendererParams<DiscountCode>) =>
        p.data ? nameWithInitial(p.data.code, p.data.note) : '',
    },
    {
      headerName: 'Discount',
      width: 115,
      valueGetter: (p) =>
        p.data
          ? p.data.type === 'percent'
            ? `${p.data.value}% off`
            : `${formatInr(p.data.value)} off`
          : '',
    },
    {
      headerName: 'For',
      flex: 1,
      minWidth: 160,
      valueGetter: (p) => {
        const d = p.data;
        if (!d) return '';
        const svc = d.services.length
          ? d.services.map((s) => this.names.serviceName(s)).join(', ')
          : 'Every service';
        return d.firstSessionOnly ? `${svc} · first session` : svc;
      },
    },
    {
      headerName: 'Valid',
      width: 200,
      valueGetter: (p) => {
        const d = p.data;
        if (!d || (!d.validFrom && !d.validTo)) return 'Always';
        return `${d.validFrom ? formatDate(d.validFrom) : '…'} to ${d.validTo ? formatDate(d.validTo) : '…'}`;
      },
    },
    {
      headerName: 'Used',
      width: 95,
      type: 'rightAligned',
      valueGetter: (p) =>
        p.data
          ? `${codeUses(p.data.code, this.store.bookings())}${p.data.maxUses ? ' / ' + p.data.maxUses : ''}`
          : '',
    },
    {
      headerName: 'Status',
      colId: 'state',
      width: 125,
      valueGetter: (p) => (p.data ? this.codeState(p.data) : ''),
      cellRenderer: badge(CODE_STATE),
    },
    {
      headerName: 'Actions',
      colId: 'actions',
      width: 160,
      sortable: false,
      filter: false,
      pinned: pinRightOnWideScreens(),
      cellRenderer: rowButtons<DiscountCode>((d) =>
        this.owner()
          ? [
              { label: 'Edit', className: 'btn-outline-primary', onClick: (x) => this.editCode(x) },
              ...(codeUses(d.code, this.store.bookings())
                ? []
                : [
                    {
                      label: 'Delete',
                      className: 'btn-outline-danger',
                      onClick: (x: DiscountCode) => void this.deleteCode(x),
                    },
                  ]),
            ]
          : [],
      ),
    },
  ];

  private panel(component: Type<unknown>, labelledBy: string, size = 'rtb-offcanvas-lg') {
    return this.offcanvas.open(component, {
      position: 'end',
      panelClass: size,
      backdrop: 'static',
      ariaLabelledBy: labelledBy,
    });
  }

  sell(record: ClientPackage | null): void {
    if (!this.store.packages().some((p) => p.active) && !record) {
      void this.alerts.error('No packages on sale', 'Add a package type first.');
      return;
    }
    const ref = this.panel(ClientPackageForm, 'client-package-title', 'rtb-offcanvas-xl');
    (ref.componentInstance as ClientPackageForm).record = record;
  }

  editPackage(pkg: SessionPackage | null): void {
    const ref = this.panel(PackageForm, 'package-form-title');
    (ref.componentInstance as PackageForm).pkg = pkg;
  }

  editCode(d: DiscountCode | null): void {
    const ref = this.panel(DiscountForm, 'discount-form-title');
    (ref.componentInstance as DiscountForm).discount = d;
  }

  async deleteCode(d: DiscountCode): Promise<void> {
    if (
      !(await this.alerts.confirmDelete(
        `Delete ${d.code}?`,
        'It has not been used, so nothing else changes.',
      ))
    )
      return;
    await this.store.deleteDiscount(d.code);
    void this.alerts.toast('Code deleted');
  }
}
