import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Meta } from '@angular/platform-browser';
import {
  ActivatedRoute,
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { NgbOffcanvas } from '@ng-bootstrap/ng-bootstrap';
import { filter, map } from 'rxjs';
import { DataStore } from '../../app/core/data-store';
import { Access, Area } from '../core/access';
import { AdminAuthService } from '../core/admin-auth.service';
import { AdminAlerts } from '../core/alerts.service';

@Component({
  selector: 'app-admin-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NgTemplateOutlet],
  templateUrl: './admin-shell.html',
  styleUrl: './admin-shell.scss',
})
export class AdminShell {
  readonly auth = inject(AdminAuthService);
  readonly store = inject(DataStore);
  private readonly access = inject(Access);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly offcanvas = inject(NgbOffcanvas);
  private readonly alerts = inject(AdminAlerts);

  private readonly allNav = [
    { group: 'Overview', items: [{ path: 'dashboard', label: 'Dashboard', icon: '◔' }] },
    {
      group: 'Practice',
      items: [
        { path: 'bookings', label: 'Bookings', icon: '✎' },
        { path: 'enquiries', label: 'Enquiries', icon: '✉' },
        { path: 'waitlist', label: 'Waitlist', icon: '⧗' },
        { path: 'availability', label: 'Availability', icon: '▦' },
      ],
    },
    {
      group: 'Growth',
      items: [
        { path: 'offers', label: 'Packages & codes', icon: '%' },
        { path: 'feedback', label: 'Feedback', icon: '★' },
        { path: 'reports', label: 'Reports', icon: '▤' },
      ],
    },
    {
      group: 'Catalogue',
      items: [
        { path: 'services', label: 'Services', icon: '▣' },
        { path: 'therapists', label: 'Therapists', icon: '☺' },
      ],
    },
    {
      group: 'Settings',
      items: [
        { path: 'settings', label: 'Practice settings', icon: '⚙' },
        { path: 'users', label: 'Admin users', icon: '⚿' },
      ],
    },
  ];

  // only what this login may open; empty groups disappear
  readonly nav = computed(() =>
    this.allNav
      .map((g) => ({ ...g, items: g.items.filter((i) => this.access.can(i.path as Area)) }))
      .filter((g) => g.items.length),
  );

  readonly counts = computed<Record<string, number>>(() => ({
    bookings: this.access.bookings().filter((b) => b.status === 'pending_payment').length,
    enquiries: this.access.seesEnquiries()
      ? this.store.enquiries().filter((e) => e.status === 'new').length
      : 0,
    waitlist: this.access.can('waitlist')
      ? this.store.waitlist().filter((w) => w.status === 'waiting').length
      : 0,
    feedback: this.access.feedback().filter((f) => f.contactMe && !f.handled).length,
  }));

  readonly heading = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.currentHeading()),
    ),
    { initialValue: this.currentHeading() },
  );

  constructor() {
    inject(Meta).updateTag({ name: 'robots', content: 'noindex' });
    void this.store.load();
  }

  private currentHeading(): string {
    let r = this.route.snapshot;
    while (r.firstChild) r = r.firstChild;
    return (r.data['heading'] as string | undefined) ?? 'Admin';
  }

  openMenu(content: TemplateRef<unknown>): void {
    this.offcanvas.open(content, { position: 'start', panelClass: 'rtb-portal-menu' });
  }

  async lock(): Promise<void> {
    this.offcanvas.dismiss();
    if (
      !(await this.alerts.confirm(
        'Lock the admin portal?',
        'You will need your password to come back in.',
        'Lock',
      ))
    )
      return;
    this.auth.lock();
    void this.router.navigateByUrl('/admin/login');
  }
}
