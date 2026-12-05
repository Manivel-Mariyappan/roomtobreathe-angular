import { RenderMode, ServerRoute } from '@angular/ssr';
import { SERVICES } from './data/content';

// public pages are prerendered; the admin and unknown urls render in the browser
export const serverRoutes: ServerRoute[] = [
  { path: 'admin', renderMode: RenderMode.Client },
  { path: 'admin/**', renderMode: RenderMode.Client },
  { path: 'booking-calendar/**', renderMode: RenderMode.Client },
  {
    path: 'service-page/:slug',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => SERVICES.map((s) => ({ slug: s.slug })),
  },
  { path: '**', renderMode: RenderMode.Prerender },
];
