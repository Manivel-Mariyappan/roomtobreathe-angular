import { RenderMode, ServerRoute } from '@angular/ssr';

// public pages are prerendered; the admin and unknown urls render in the browser
export const serverRoutes: ServerRoute[] = [
  { path: 'admin', renderMode: RenderMode.Client },
  { path: 'admin/**', renderMode: RenderMode.Client },
  { path: 'booking-calendar/**', renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Prerender },
];
