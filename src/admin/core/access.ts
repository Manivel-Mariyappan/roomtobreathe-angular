import { Injectable, computed, inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { DataStore } from '../../app/core/data-store';
import { AdminRole } from '../../app/data/models';
import { AdminAuthService } from './admin-auth.service';

export type Area =
  | 'dashboard'
  | 'bookings'
  | 'enquiries'
  | 'availability'
  | 'waitlist'
  | 'offers'
  | 'feedback'
  | 'reports'
  | 'services'
  | 'therapists'
  | 'settings'
  | 'users';

// Who can open what.
//  Owner: everything.
//  Front desk: scheduling for everyone, enquiries; no money settings, catalogue or accounts,
//    and not the therapists' notes for the next visit.
//  Therapist: only their own sessions, their own hours, their own clients' history and the
//    feedback on their own sessions.
//  Reports (money, payouts) stay with the owner.
const AREAS: Record<AdminRole, Area[]> = {
  Owner: [
    'dashboard',
    'bookings',
    'enquiries',
    'availability',
    'waitlist',
    'offers',
    'feedback',
    'reports',
    'services',
    'therapists',
    'settings',
    'users',
  ],
  'Front desk': ['dashboard', 'bookings', 'enquiries', 'availability', 'waitlist', 'offers'],
  Therapist: ['dashboard', 'bookings', 'availability', 'feedback'],
};

export const ROLE_SUMMARY: Record<AdminRole, string> = {
  Owner: 'Owner: everything, including payments, reports, services, therapists and users',
  'Front desk': 'Front desk: bookings, enquiries, waitlist, packages and availability for everyone',
  Therapist: 'Therapist: only their own sessions, hours, client history and feedback',
};

// In this phase the checks run in the browser, which keeps honest people out of the wrong
// screens. The backend must apply the same rules before this holds real client data.
@Injectable({ providedIn: 'root' })
export class Access {
  private readonly auth = inject(AdminAuthService);
  private readonly store = inject(DataStore);

  readonly role = computed<AdminRole | null>(() => this.auth.currentUser()?.role ?? null);
  readonly isOwner = computed(() => this.role() === 'Owner');
  // the therapist a Therapist login is limited to; null means everyone
  readonly therapistScope = computed(() => {
    const u = this.auth.currentUser();
    return u?.role === 'Therapist' ? u.therapistId || '-' : null;
  });
  readonly seesEnquiries = computed(() => this.can('enquiries'));
  // practice-wide rules and closures
  readonly managesSchedule = computed(
    () => this.role() === 'Owner' || this.role() === 'Front desk',
  );
  // notes therapists leave for the next session stay with clinicians
  readonly seesSessionNotes = computed(() => this.role() !== 'Front desk');

  readonly bookings = computed(() => {
    const scope = this.therapistScope();
    const all = this.store.bookings();
    return scope ? all.filter((b) => b.therapistId === scope) : all;
  });
  readonly therapists = computed(() => {
    const scope = this.therapistScope();
    const all = this.store.therapists();
    return scope ? all.filter((t) => t.id === scope) : all;
  });

  readonly feedback = computed(() => {
    const scope = this.therapistScope();
    const all = this.store.feedback();
    return scope ? all.filter((f) => f.therapistId === scope) : all;
  });

  can(area: Area): boolean {
    const r = this.role();
    return !!r && AREAS[r].includes(area);
  }
}

// Route guard; waits for the data so a page refresh doesn't bounce a signed-in user.
export const areaGuard =
  (area: Area): CanActivateFn =>
  async () => {
    const access = inject(Access);
    const router = inject(Router);
    await inject(DataStore).load();
    return access.can(area) || router.createUrlTree(['/admin/dashboard']);
  };
