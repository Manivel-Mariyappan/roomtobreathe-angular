import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { SITE } from '../data/content';
import { DataStore } from './data-store';

type Choice = 'granted' | 'denied';
const CHOICE_KEY = 'rtb-cookie-choice';
const VISIT_KEY = 'rtb-visit';

// Counts visits only after the visitor accepts analytics cookies. Until then nothing is
// recorded. Visits are kept with the practice's own data (no third party); if a Google
// Analytics id is set in SITE.analyticsId, GA4 is loaded too, again only after consent.
@Injectable({ providedIn: 'root' })
export class Analytics {
  private readonly store = inject(DataStore);
  private readonly router = inject(Router);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private started = false;
  private gaLoaded = false;

  readonly choice = signal<Choice | null>(null);
  readonly bannerOpen = signal(false);

  start(): void {
    if (!this.browser || this.started) return;
    this.started = true;
    const saved = localStorage.getItem(CHOICE_KEY);
    this.choice.set(saved === 'granted' || saved === 'denied' ? saved : null);
    this.bannerOpen.set(!this.choice());
    if (this.choice() === 'granted') {
      this.loadGa();
      this.pageView(this.router.url);
    }
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => this.choice() === 'granted' && this.pageView(e.urlAfterRedirects));
  }

  accept(): void {
    this.save('granted');
    this.loadGa();
    this.pageView(this.router.url);
  }

  reject(): void {
    this.save('denied');
  }

  // "Cookie settings" in the footer
  reopen(): void {
    this.bannerOpen.set(true);
  }

  event(kind: 'booking_start' | 'booking_done'): void {
    if (this.choice() !== 'granted') return;
    void this.store.track({ kind });
    this.gtag('event', kind === 'booking_start' ? 'begin_checkout' : 'purchase');
  }

  private save(choice: Choice) {
    localStorage.setItem(CHOICE_KEY, choice);
    this.choice.set(choice);
    this.bannerOpen.set(false);
  }

  private pageView(url: string) {
    const page = url.split(/[?#]/)[0] || '/';
    if (page.startsWith('/admin')) return;
    const newVisitor = !sessionStorage.getItem(VISIT_KEY);
    if (newVisitor) sessionStorage.setItem(VISIT_KEY, '1');
    void this.store.track({ kind: 'view', page, source: this.source(), newVisitor });
    this.gtag('event', 'page_view', { page_path: page });
  }

  // where the visitor came from, in the groups the reports use
  private source(): string {
    const utm = new URLSearchParams(location.search).get('utm_source')?.toLowerCase() ?? '';
    const ref = document.referrer ? new URL(document.referrer).hostname : '';
    const from = utm || ref;
    if (!from || ref === location.hostname) return 'Direct';
    if (/google|bing|duckduckgo|yahoo/.test(from)) return 'Google';
    if (/instagram|facebook|fb\.|threads/.test(from)) return 'Instagram';
    if (/whatsapp|wa\.me/.test(from)) return 'WhatsApp';
    return 'Referral';
  }

  private loadGa() {
    const id = SITE.analyticsId;
    if (!id || this.gaLoaded) return;
    this.gaLoaded = true;
    const w = window as unknown as { dataLayer: unknown[]; gtag: (...a: unknown[]) => void };
    w.dataLayer = w.dataLayer || [];
    w.gtag = function () {
      // gtag expects the arguments object itself
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer.push(arguments);
    };
    w.gtag('js', new Date());
    w.gtag('config', id, { anonymize_ip: true, send_page_view: false });
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.append(s);
  }

  private gtag(...args: unknown[]) {
    const g = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
    if (this.gaLoaded && g) g(...args);
  }
}
