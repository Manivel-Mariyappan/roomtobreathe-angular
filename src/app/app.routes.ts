import { Routes } from '@angular/router';
import { PublicLayout } from './layout/public-layout';
import { Home } from './pages/home';
import { CONCERNS, SERVICES } from './data/content';

// same urls as the old Wix site, so existing links and rankings keep working
export const routes: Routes = [
  {
    path: '',
    component: PublicLayout,
    children: [
      { path: '', component: Home, pathMatch: 'full' },
      { path: 'about-us', loadComponent: () => import('./pages/about').then((m) => m.AboutPage) },
      {
        path: 'how-therapy-works',
        loadComponent: () => import('./pages/how').then((m) => m.HowPage),
      },
      { path: 'book-online', loadComponent: () => import('./pages/book').then((m) => m.BookPage) },
      // services are edited in the admin, so any slug; the built-in ones are prerendered
      {
        path: 'service-page/:slug',
        loadComponent: () => import('./pages/service').then((m) => m.ServicePage),
      },
      {
        path: 'concerns',
        loadComponent: () => import('./pages/concerns').then((m) => m.ConcernsPage),
      },
      ...CONCERNS.map((c) => ({
        path: c.slug,
        data: { slug: c.slug },
        loadComponent: () => import('./pages/concern').then((m) => m.ConcernPage),
      })),
      {
        path: 'take-an-assessment',
        loadComponent: () => import('./pages/assessment').then((m) => m.AssessmentPage),
      },
      {
        path: 'blogs-resources',
        loadComponent: () => import('./pages/resources').then((m) => m.ResourcesPage),
      },
      {
        path: 'self-help-worksheets',
        loadComponent: () => import('./pages/worksheets').then((m) => m.WorksheetsPage),
      },
      {
        path: 'workshops-and-corporate',
        loadComponent: () => import('./pages/workshops').then((m) => m.WorkshopsPage),
      },
      { path: 'faq', loadComponent: () => import('./pages/faq').then((m) => m.FaqPage) },
      {
        path: 'contact-us',
        loadComponent: () => import('./pages/contact').then((m) => m.ContactPage),
      },
      {
        path: 'booking-policy',
        loadComponent: () => import('./pages/policies').then((m) => m.BookingPolicyPage),
      },
      {
        path: 'consent',
        loadComponent: () => import('./pages/policies').then((m) => m.ConsentPage),
      },
      {
        path: 'privacy-policy',
        loadComponent: () => import('./pages/policies').then((m) => m.PrivacyPage),
      },
      {
        path: 'feedback',
        loadComponent: () => import('./pages/feedback').then((m) => m.FeedbackPage),
      },
      {
        path: 'careers',
        loadComponent: () => import('./pages/policies').then((m) => m.CareersPage),
      },
      // old Wix booking-calendar links
      ...SERVICES.map((s) => ({
        path: `booking-calendar/${s.slug}`,
        redirectTo: () => `/book-online?service=${s.slug}`,
      })),
    ],
  },
  {
    path: 'admin',
    loadChildren: () => import('../admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    path: '**',
    component: PublicLayout,
    children: [
      { path: '', loadComponent: () => import('./pages/policies').then((m) => m.NotFoundPage) },
    ],
  },
];
