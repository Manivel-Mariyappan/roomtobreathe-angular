import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { DataStore } from '../core/data-store';
import { Icon } from '../shared/icon';
import { AdminAuth } from './admin-auth';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon],
  template: `
    <a class="visually-hidden-focusable skip-link" href="#admin-main">Skip to content</a>
    <div class="admin" [class.nav-open]="open()">
      <aside class="admin-side" aria-label="Admin">
        <div class="admin-brand">
          <a routerLink="/admin"><img src="assets/img/logo.png" alt="Room to Breathe" height="36"></a>
          <button class="btn btn-sm btn-light d-lg-none" type="button" (click)="open.set(false)" aria-label="Close menu">✕</button>
        </div>
        <nav class="admin-nav">
          @for (n of nav; track n.path) {
            <a [routerLink]="n.path" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: n.path === '/admin' }">
              <app-icon [name]="n.icon" /><span>{{ n.label }}</span>
              @if (n.path === '/admin/enquiries' && newEnquiries()) { <span class="admin-count" [attr.aria-label]="newEnquiries() + ' new'">{{ newEnquiries() }}</span> }
              @if (n.path === '/admin/bookings' && awaiting()) { <span class="admin-count warn" [attr.aria-label]="awaiting() + ' awaiting payment'">{{ awaiting() }}</span> }
            </a>
          }
        </nav>
        <div class="admin-side-foot">
          <a routerLink="/" target="_blank" class="small">View website ↗</a>
          <span class="small text-truncate">{{ auth.user() }}</span>
          <button class="btn btn-sm btn-outline-light" type="button" (click)="logout()">Sign out</button>
        </div>
      </aside>
      <div class="admin-scrim d-lg-none" (click)="open.set(false)"></div>
      <div class="admin-main">
        <header class="admin-top">
          <button class="btn btn-light d-lg-none" type="button" (click)="open.set(true)" aria-label="Open menu" [attr.aria-expanded]="open()">☰</button>
          <span class="admin-top-title">Practice dashboard</span>
          <span class="badge rounded-pill admin-mode" title="Data is stored in this browser (JSON). Connect the backend to share it across devices.">Local JSON data</span>
        </header>
        <main id="admin-main" class="admin-content" tabindex="-1">
          @if (store.ready()) { <router-outlet /> } @else { <p class="text-muted-rtb">Loading data…</p> }
        </main>
      </div>
    </div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLayout {
  protected readonly auth = inject(AdminAuth);
  protected readonly store = inject(DataStore);
  private readonly router = inject(Router);
  protected readonly open = signal(false);
  protected readonly nav = [
    { path: '/admin', label: 'Overview', icon: 'sparkle' },
    { path: '/admin/bookings', label: 'Bookings', icon: 'calendar' },
    { path: '/admin/availability', label: 'Availability', icon: 'clock' },
    { path: '/admin/enquiries', label: 'Enquiries', icon: 'mail' },
    { path: '/admin/settings', label: 'Settings', icon: 'shield' },
  ];
  protected readonly newEnquiries = computed(() => this.store.enquiries().filter((e) => e.status === 'new').length);
  protected readonly awaiting = computed(() => this.store.bookings().filter((b) => b.status === 'pending_payment').length);

  constructor() {
    inject(Title).setTitle('Dashboard | Room to Breathe admin');
    inject(Meta).updateTag({ name: 'robots', content: 'noindex, nofollow' });
    this.store.load();
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe(() => this.open.set(false));
  }

  protected logout() { this.auth.logout(); this.router.navigateByUrl('/admin/login'); }
}
