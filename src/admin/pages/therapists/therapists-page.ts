import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgbOffcanvas } from '@ng-bootstrap/ng-bootstrap';
import { AgGridAngular } from 'ag-grid-angular';
import { ColDef, ICellRendererParams } from 'ag-grid-community';
import { DataStore } from '../../../app/core/data-store';
import { todayIST } from '../../../app/core/availability';
import { Therapist } from '../../../app/data/models';
import { AdminAlerts } from '../../core/alerts.service';
import { Lookups } from '../../core/lookups';
import {
  adminGridTheme,
  badge,
  nameWithInitial,
  pinRightOnWideScreens,
  rowButtons,
} from '../../shared/grid';
import { UiOnlyNote } from '../../shared/ui-only-note';
import { TherapistForm } from './therapist-form';

const ACTIVE_BADGE = {
  Active: { label: 'Taking bookings', color: 'success' },
  Inactive: { label: 'Inactive', color: 'secondary' },
};

@Component({
  selector: 'app-therapists-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AgGridAngular, RouterLink, UiOnlyNote],
  template: `
    <admin-ui-only-note api="/api/therapists" />
    <div class="card border-0 shadow-sm">
      <div class="card-header bg-white d-flex flex-wrap align-items-center gap-3 py-3">
        <input
          type="search"
          class="form-control form-control-sm"
          style="max-width: 300px"
          placeholder="Search by name, role or focus"
          aria-label="Search therapists"
          (input)="search.set($any($event.target).value)"
        />
        <div class="form-check form-switch mb-0">
          <input
            class="form-check-input"
            type="checkbox"
            role="switch"
            id="t-all"
            [checked]="showAll()"
            (change)="showAll.set($any($event.target).checked)"
          />
          <label class="form-check-label small" for="t-all">Show inactive therapists</label>
        </div>
        <button type="button" class="btn btn-sm btn-primary ms-auto" (click)="open(null)">
          + Add therapist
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
        [rowClassRules]="{ 'row-deleted': isInactive }"
        [quickFilterText]="search()"
        [rowHeight]="54"
      />
    </div>
    <p class="small text-body-secondary mt-2">
      Weekly hours and days off for each therapist are set under
      <a routerLink="/admin/availability">Availability</a>. Clients can pick a therapist or take the
      first one free.
    </p>
  `,
})
export class TherapistsPage {
  private readonly store = inject(DataStore);
  private readonly offcanvas = inject(NgbOffcanvas);
  private readonly alerts = inject(AdminAlerts);
  private readonly names = inject(Lookups);

  readonly theme = adminGridTheme;
  readonly search = signal('');
  readonly showAll = signal(false);
  readonly getRowId = (p: { data: Therapist }) => p.data.id;
  readonly isInactive = (p: { data?: Therapist }) => !!p.data && !p.data.active;

  readonly rows = computed(() => this.store.therapists().filter((t) => this.showAll() || t.active));

  private weeklyCount(t: Therapist): number {
    return Object.values(t.weekly).reduce((n, list) => n + list.length, 0);
  }

  readonly columns: ColDef<Therapist>[] = [
    { headerName: '#', field: 'order', width: 70, sort: 'asc' },
    {
      headerName: 'Therapist',
      field: 'name',
      flex: 1.2,
      minWidth: 220,
      cellRenderer: (p: ICellRendererParams<Therapist>) =>
        p.data ? nameWithInitial(p.data.name, p.data.role) : '',
    },
    {
      headerName: 'Services',
      valueGetter: (p) => p.data?.services.map((s) => this.names.serviceName(s)).join(', '),
      flex: 1.3,
      minWidth: 220,
    },
    {
      headerName: 'Format',
      valueGetter: (p) => p.data?.modes.map((m) => this.names.modeName(m)).join(', '),
      width: 180,
    },
    {
      headerName: 'Weekly slots',
      valueGetter: (p) => (p.data ? this.weeklyCount(p.data) : 0),
      width: 125,
      type: 'rightAligned',
    },
    {
      headerName: 'Upcoming',
      valueGetter: (p) => this.upcoming(p.data?.id ?? ''),
      width: 110,
      type: 'rightAligned',
    },
    {
      headerName: 'Status',
      colId: 'status',
      width: 150,
      valueGetter: (p) => (p.data?.active ? 'Active' : 'Inactive'),
      cellRenderer: badge(ACTIVE_BADGE),
    },
    {
      headerName: 'Actions',
      colId: 'actions',
      width: 180,
      sortable: false,
      filter: false,
      pinned: pinRightOnWideScreens(),
      cellRenderer: rowButtons<Therapist>((t) =>
        t.active
          ? [
              { label: 'Edit', className: 'btn-outline-primary', onClick: (x) => this.open(x) },
              {
                label: 'Deactivate',
                className: 'btn-outline-danger',
                onClick: (x) => void this.deactivate(x),
              },
            ]
          : [
              { label: 'Edit', className: 'btn-outline-primary', onClick: (x) => this.open(x) },
              {
                label: 'Activate',
                className: 'btn-outline-success',
                onClick: (x) => void this.activate(x),
              },
            ],
      ),
    },
  ];

  private upcoming(id: string): number {
    const t = todayIST();
    return this.store
      .bookings()
      .filter(
        (b) =>
          b.therapistId === id &&
          b.date >= t &&
          (b.status === 'confirmed' || b.status === 'pending_payment'),
      ).length;
  }

  open(therapist: Therapist | null): void {
    const ref = this.offcanvas.open(TherapistForm, {
      position: 'end',
      panelClass: 'rtb-offcanvas-xl',
      backdrop: 'static',
      ariaLabelledBy: 'therapist-form-title',
    });
    (ref.componentInstance as TherapistForm).therapist = therapist;
  }

  async deactivate(t: Therapist): Promise<void> {
    if (this.store.therapists().filter((x) => x.active && x.id !== t.id).length === 0) {
      void this.alerts.error('Unable to deactivate', 'At least one therapist must take bookings.');
      return;
    }
    const n = this.upcoming(t.id);
    if (
      !(await this.alerts.confirm(
        `Deactivate ${t.name}?`,
        n
          ? `${t.name} has ${n} upcoming booking(s). They are kept, but you will need to reassign or cancel them from Bookings. New clients can no longer book them.`
          : `New clients can no longer book ${t.name}. You can activate them again later.`,
        'Yes, deactivate',
        'warning',
      ))
    )
      return;
    await this.store.saveTherapist({ ...t, active: false });
    void this.alerts.toast('Therapist deactivated');
  }

  async activate(t: Therapist): Promise<void> {
    await this.store.saveTherapist({ ...t, active: true });
    void this.alerts.toast(
      this.weeklyCount(t) ? 'Therapist activated' : 'Activated. Add their hours under Availability',
    );
  }
}
