import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NgbOffcanvas } from '@ng-bootstrap/ng-bootstrap';
import { AgGridAngular } from 'ag-grid-angular';
import { ColDef, ICellRendererParams } from 'ag-grid-community';
import { DataStore } from '../../../app/core/data-store';
import { AdminUser } from '../../../app/data/models';
import { AdminAuthService } from '../../core/admin-auth.service';
import { AdminAlerts } from '../../core/alerts.service';
import {
  adminGridTheme,
  badge,
  formatDateTime,
  nameWithInitial,
  pinRightOnWideScreens,
  rowButtons,
} from '../../shared/grid';
import { UiOnlyNote } from '../../shared/ui-only-note';
import { UserForm } from './user-form';

const ROLE_BADGE = {
  Owner: { label: 'Owner', color: 'warning' },
  Therapist: { label: 'Therapist', color: 'info' },
  'Front desk': { label: 'Front desk', color: 'secondary' },
};
const ACTIVE_BADGE = {
  Active: { label: 'Active', color: 'success' },
  Inactive: { label: 'Inactive', color: 'danger' },
};

@Component({
  selector: 'app-users-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AgGridAngular, UiOnlyNote],
  template: `
    <admin-ui-only-note api="/api/admin-users" />
    <div class="card border-0 shadow-sm">
      <div class="card-header bg-white d-flex flex-wrap align-items-center gap-3 py-3">
        <input
          type="search"
          class="form-control form-control-sm"
          style="max-width: 300px"
          placeholder="Search by name, username, email or mobile"
          aria-label="Search users"
          (input)="search.set($any($event.target).value)"
        />
        <div class="form-check form-switch mb-0">
          <input
            class="form-check-input"
            type="checkbox"
            role="switch"
            id="u-all"
            [checked]="showAll()"
            (change)="showAll.set($any($event.target).checked)"
          />
          <label class="form-check-label small" for="u-all">Show inactive users</label>
        </div>
        <button type="button" class="btn btn-sm btn-primary ms-auto" (click)="open(null)">
          + Add user
        </button>
      </div>
      <ag-grid-angular
        style="display: block; height: calc(100vh - 260px); min-height: 320px"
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
        [rowHeight]="54"
      />
    </div>
    <p class="small text-body-secondary mt-2">
      Owners can do everything. Therapists and front desk staff manage bookings, availability and
      enquiries.
    </p>
  `,
})
export class UsersPage {
  private readonly store = inject(DataStore);
  private readonly offcanvas = inject(NgbOffcanvas);
  private readonly alerts = inject(AdminAlerts);
  private readonly auth = inject(AdminAuthService);

  readonly theme = adminGridTheme;
  readonly search = signal('');
  readonly showAll = signal(false);
  readonly getRowId = (p: { data: AdminUser }) => p.data.id;
  readonly isInactive = (p: { data?: AdminUser }) => !!p.data && !p.data.active;

  readonly rows = computed(() => {
    const term = this.search().trim().toLowerCase();
    const digits = term.replace(/\D/g, '');
    return this.store
      .users()
      .filter(
        (u) =>
          (this.showAll() || u.active) &&
          (!term ||
            u.fullName.toLowerCase().includes(term) ||
            u.username.toLowerCase().includes(term) ||
            u.email.toLowerCase().includes(term) ||
            (!!digits && u.mobile.includes(digits))),
      );
  });

  readonly columns: ColDef<AdminUser>[] = [
    {
      headerName: 'Full name',
      field: 'fullName',
      flex: 1.4,
      minWidth: 200,
      cellRenderer: (p: ICellRendererParams<AdminUser>) =>
        p.data ? nameWithInitial(p.data.fullName) : '',
    },
    { headerName: 'Username', field: 'username', width: 140 },
    { headerName: 'Email', field: 'email', flex: 1.2, minWidth: 180 },
    { headerName: 'Mobile', field: 'mobile', width: 125 },
    { headerName: 'Role', field: 'role', width: 125, cellRenderer: badge(ROLE_BADGE) },
    {
      headerName: 'Status',
      colId: 'status',
      width: 105,
      valueGetter: (p) => (p.data?.active ? 'Active' : 'Inactive'),
      cellRenderer: badge(ACTIVE_BADGE),
    },
    {
      headerName: 'Last login',
      field: 'lastLogin',
      width: 185,
      valueFormatter: (p) => formatDateTime(p.value as string) || 'Never',
    },
    {
      headerName: 'Actions',
      colId: 'actions',
      width: 165,
      sortable: false,
      filter: false,
      pinned: pinRightOnWideScreens(),
      // inactive users can only be activated, not edited
      cellRenderer: rowButtons<AdminUser>((u) =>
        u.active
          ? [
              { label: 'Edit', className: 'btn-outline-primary', onClick: (x) => this.open(x) },
              {
                label: 'Delete',
                className: 'btn-outline-danger',
                onClick: (x) => void this.remove(x),
              },
            ]
          : [
              {
                label: 'Activate',
                className: 'btn-outline-success',
                onClick: (x) => void this.activate(x),
              },
            ],
      ),
    },
  ];

  open(user: AdminUser | null): void {
    const ref = this.offcanvas.open(UserForm, {
      position: 'end',
      panelClass: 'rtb-offcanvas-lg',
      backdrop: 'static',
      ariaLabelledBy: 'user-form-title',
    });
    (ref.componentInstance as UserForm).user = user;
  }

  async remove(u: AdminUser): Promise<void> {
    if (u.username === this.auth.currentUser()?.username) {
      void this.alerts.error(
        'Unable to delete',
        'You cannot delete the account you are signed in with.',
      );
      return;
    }
    const owners = this.store
      .users()
      .filter((x) => x.role === 'Owner' && x.active && x.id !== u.id);
    if (u.role === 'Owner' && owners.length === 0) {
      void this.alerts.error('Unable to delete', 'At least one active Owner account is required.');
      return;
    }
    if (
      !(await this.alerts.confirmDelete(
        `Delete ${u.fullName}?`,
        `The account "${u.username}" will no longer be able to sign in. You can activate it again from Show inactive users.`,
      ))
    )
      return;
    await this.store.upsertUser({ ...u, active: false });
    void this.alerts.toast('User deleted');
  }

  async activate(u: AdminUser): Promise<void> {
    if (
      !(await this.alerts.confirm(
        `Activate ${u.fullName}?`,
        `The account "${u.username}" will be able to sign in to the admin portal again.`,
        'Yes, activate',
      ))
    )
      return;
    await this.store.upsertUser({ ...u, active: true });
    void this.alerts.toast('User activated');
  }
}
