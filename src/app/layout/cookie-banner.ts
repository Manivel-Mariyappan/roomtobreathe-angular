import { ChangeDetectionStrategy, Component, afterNextRender, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Analytics } from '../core/analytics';

@Component({
  selector: 'app-cookie-banner',
  imports: [RouterLink],
  template: `
    @if (analytics.bannerOpen()) {
      <div class="cookie-banner" role="region" aria-label="Cookie choice">
        <p class="mb-0">
          We'd like to count visits to improve this website. This uses a small analytics cookie and
          never records anything you type.
          <a routerLink="/privacy-policy" fragment="cookies">Read more</a>
        </p>
        <div class="d-flex gap-2 flex-shrink-0">
          <button type="button" class="btn btn-sm btn-outline-primary" (click)="analytics.reject()">
            No, thanks
          </button>
          <button type="button" class="btn btn-sm btn-primary" (click)="analytics.accept()">
            Accept
          </button>
        </div>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CookieBanner {
  protected readonly analytics = inject(Analytics);

  constructor() {
    // after hydration, so the prerendered page and the first render match
    afterNextRender(() => this.analytics.start());
  }
}
