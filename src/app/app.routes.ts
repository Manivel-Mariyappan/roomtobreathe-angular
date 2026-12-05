import { Routes } from '@angular/router';
import { PublicLayout } from './layout/public-layout';
import { Home } from './pages/home';
import { CONCERNS, SERVICES } from './data/content';
import { adminGuard } from './admin/admin-auth';

/** URLs match the original Wix site so existing links and search rankings carry over. */
export const routes: Routes = [
  {
    path: '',
    component: PublicLayout,
    children: [
      { path: '', component: Home, pathMatch: 'full' },
      { path: 'about-us', loadComponent: () => import('./pages/about').then((m) => m.AboutPage) },
      { path: 'how-therapy-works', loadComponent: () => import('./pages/how').then((m) => m.HowPage) },
      { path: 'book-online', loadComponent: () => import('./pages/book').then((m) => m.BookPage) },
      ...SERVICES.map((s) => ({ path: `service-page/${s.slug}`, data: { slug: s.slug }, loadComponent: () => import('./pages/service').then((m) => m.ServicePage) })),
      { path: 'concerns', loadComponent: () => import('./pages/concerns').then((m) => m.ConcernsPage) },
      ...CONCERNS.map((c) => ({ path: c.slug, data: { slug: c.slug }, loadComponent: () => import('./pages/concern').then((m) => m.ConcernPage) })),
      { path: 'take-an-assessment', loadComponent: () => import('./pages/assessment').then((m) => m.AssessmentPage) },
      { path: 'blogs-resources', loadComponent: () => import('./pages/resources').then((m) => m.ResourcesPage) },
      { path: 'faq', loadComponent: () => import('./pages/faq').then((m) => m.FaqPage) },
      { path: 'contact-us', loadComponent: () => import('./pages/contact').then((m) => m.ContactPage) },
      { path: 'booking-policy', loadComponent: () => import('./pages/policies').then((m) => m.BookingPolicyPage) },
      { path: 'privacy-policy', loadComponent: () => import('./pages/policies').then((m) => m.PrivacyPage) },
      { path: 'careers', loadComponent: () => import('./pages/policies').then((m) => m.CareersPage) },
      // Old Wix booking-calendar links → on-site booking
      ...SERVICES.map((s) => ({ path: `booking-calendar/${s.slug}`, redirectTo: () => `/book-online?service=${s.slug}` })),
    ],
  },
  { path: 'admin/login', loadComponent: () => import('./admin/login').then((m) => m.AdminLogin) },
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadComponent: () => import('./admin/admin-layout').then((m) => m.AdminLayout),
    children: [
      { path: '', loadComponent: () => import('./admin/dashboard').then((m) => m.AdminDashboard) },
      { path: 'bookings', loadComponent: () => import('./admin/bookings').then((m) => m.AdminBookings) },
      { path: 'availability', loadComponent: () => import('./admin/availability').then((m) => m.AdminAvailability) },
      { path: 'enquiries', loadComponent: () => import('./admin/enquiries').then((m) => m.AdminEnquiries) },
      { path: 'settings', loadComponent: () => import('./admin/settings').then((m) => m.AdminSettings) },
    ],
  },
  { path: '**', component: PublicLayout, children: [{ path: '', loadComponent: () => import('./pages/policies').then((m) => m.NotFoundPage) }] },
];
