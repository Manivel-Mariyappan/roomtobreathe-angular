import { DOCUMENT, Injectable, inject } from '@angular/core';
import { SITE } from '../data/content';

export type SubmitResult = 'sent' | 'email-app';

// Posts to SITE.formEndpoint (Formspree / Web3Forms). Without one it opens the mail app instead.
@Injectable({ providedIn: 'root' })
export class FormService {
  private readonly doc = inject(DOCUMENT);
  readonly hasEndpoint = !!SITE.formEndpoint;

  async submit(subject: string, data: Record<string, unknown>): Promise<SubmitResult> {
    if (data['_gotcha']) return 'sent'; // honeypot: silently drop bots
    const clean = Object.fromEntries(Object.entries(data).filter(([k]) => k !== '_gotcha'));
    if (SITE.formEndpoint) {
      const res = await fetch(SITE.formEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ subject, ...clean }),
      });
      if (!res.ok) throw new Error('Form submission failed');
      return 'sent';
    }
    const body = Object.entries(clean)
      .map(
        ([k, v]) =>
          `${k.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ')}: ${Array.isArray(v) ? v.join(', ') : (v ?? '')}`,
      )
      .join('\n');
    this.doc.defaultView!.location.href = `mailto:${SITE.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    return 'email-app';
  }
}
