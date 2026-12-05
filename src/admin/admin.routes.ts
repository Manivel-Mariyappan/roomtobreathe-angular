import { Routes } from '@angular/router';
import { NgbDateParserFormatter, NgbOffcanvas } from '@ng-bootstrap/ng-bootstrap';
import { provideSweetAlert2 } from '@sweetalert2/ngx-sweetalert2';
import { adminStylesGuard } from './core/admin-styles';
import { adminGuard } from './core/admin.guard';
import { areaGuard } from './core/access';
import { AdminAlerts } from './core/alerts.service';
import { DmyDateFormatter } from './core/date-formatter';

const page = (heading: string) => ({ title: `${heading} | Admin`, data: { heading } });

// Lazy-loaded from app.routes.ts, so website visitors never download any of this.
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    canActivate: [adminStylesGuard],
    // NgbOffcanvas is provided again here so the offcanvas forms can inject AdminAlerts
    providers: [
      provideSweetAlert2(),
      AdminAlerts,
      NgbOffcanvas,
      { provide: NgbDateParserFormatter, useClass: DmyDateFormatter },
    ],
    children: [
      {
        path: 'login',
        loadComponent: () => import('./pages/login/login').then((m) => m.LoginPage),
        title: 'Admin login | Room to Breathe',
      },
      {
        path: '',
        canActivate: [adminGuard],
        loadComponent: () => import('./layout/admin-shell').then((m) => m.AdminShell),
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
          {
            path: 'dashboard',
            canActivate: [areaGuard('dashboard')],
            loadComponent: () =>
              import('./pages/dashboard/dashboard-page').then((m) => m.DashboardPage),
            ...page('Dashboard'),
          },
          {
            path: 'bookings',
            canActivate: [areaGuard('bookings')],
            loadComponent: () =>
              import('./pages/bookings/bookings-page').then((m) => m.BookingsPage),
            ...page('Bookings'),
          },
          {
            path: 'enquiries',
            canActivate: [areaGuard('enquiries')],
            loadComponent: () =>
              import('./pages/enquiries/enquiries-page').then((m) => m.EnquiriesPage),
            ...page('Enquiries'),
          },
          {
            path: 'waitlist',
            canActivate: [areaGuard('waitlist')],
            loadComponent: () =>
              import('./pages/waitlist/waitlist-page').then((m) => m.WaitlistPage),
            ...page('Waitlist'),
          },
          {
            path: 'offers',
            canActivate: [areaGuard('offers')],
            loadComponent: () => import('./pages/offers/offers-page').then((m) => m.OffersPage),
            ...page('Packages and discount codes'),
          },
          {
            path: 'feedback',
            canActivate: [areaGuard('feedback')],
            loadComponent: () =>
              import('./pages/feedback/feedback-page').then((m) => m.FeedbackPage),
            ...page('Client feedback'),
          },
          {
            path: 'reports',
            canActivate: [areaGuard('reports')],
            loadComponent: () => import('./pages/reports/reports-page').then((m) => m.ReportsPage),
            ...page('Reports'),
          },
          {
            path: 'services',
            canActivate: [areaGuard('services')],
            loadComponent: () =>
              import('./pages/services/services-page').then((m) => m.ServicesPage),
            ...page('Services'),
          },
          {
            path: 'therapists',
            canActivate: [areaGuard('therapists')],
            loadComponent: () =>
              import('./pages/therapists/therapists-page').then((m) => m.TherapistsPage),
            ...page('Therapists'),
          },
          {
            path: 'availability',
            canActivate: [areaGuard('availability')],
            loadComponent: () =>
              import('./pages/availability/availability-page').then((m) => m.AvailabilityPage),
            ...page('Availability'),
          },
          {
            path: 'settings',
            canActivate: [areaGuard('settings')],
            loadComponent: () =>
              import('./pages/settings/settings-page').then((m) => m.SettingsPage),
            ...page('Practice settings'),
          },
          {
            path: 'users',
            canActivate: [areaGuard('users')],
            loadComponent: () => import('./pages/users/users-page').then((m) => m.UsersPage),
            ...page('Admin users'),
          },
        ],
      },
    ],
  },
];
