import { RenderMode, ServerRoute } from '@angular/ssr';

/** Public pages are prerendered to static HTML (fast, SEO-friendly). Admin and unknown URLs render in the browser. */
export const serverRoutes: ServerRoute[] = [
  { path: 'admin', renderMode: RenderMode.Client },
  { path: 'admin/**', renderMode: RenderMode.Client },
  { path: 'booking-calendar/**', renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Prerender },
];
