import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BOOKING_POLICY, SERVICES, SITE } from '../data/content';
import { SeoService } from '../core/seo.service';
import { Icon } from '../shared/icon';
import { Reveal } from '../shared/reveal';
import { FaqList, PageHero, Steps } from '../shared/sections';
import { inr, serviceBySlug } from '../shared/util';

@Component({
  selector: 'app-service',
  imports: [RouterLink, Icon, Reveal, FaqList, PageHero, Steps],
  template: ` @let s = this.s();
    <app-page-hero
      [crumbs]="[
        ['Services', 'book-online'],
        [s.name, 'service-page/' + s.slug],
      ]"
      eyebrow="Service"
      [heading]="s.name"
      [lead]="s.short"
      [icon]="s.icon"
    >
      <div class="d-flex flex-wrap gap-2 mt-4">
        <span class="pill"><app-icon name="clock" /> {{ s.duration }}</span
        ><span class="pill"><app-icon name="video" /> Online video</span
        ><span class="pill">{{ inr(s.price) }} per session</span>
      </div>
      <div class="d-flex flex-wrap gap-3 mt-4">
        <a
          class="btn btn-accent"
          routerLink="/book-online"
          [queryParams]="{ service: s.slug }"
          fragment="book"
          >Book now · {{ inr(s.price) }} <app-icon name="arrow"
        /></a>
        <a class="btn btn-outline-primary" [href]="'mailto:' + site.email">Ask a question</a>
      </div>
    </app-page-hero>
    <section class="section">
      <div class="container">
        <div class="row g-5">
          <div class="col-lg-7 prose lead" appReveal>
            @for (p of s.description; track $index) {
              <p>{{ p }}</p>
            }
            <p class="note">{{ s.closing }}</p>
          </div>
          <div class="col-lg-5">
            <aside class="card card-soft sticky-lg" appReveal>
              <div class="card-body">
                <h2 class="h3">This may be right for you if…</h2>
                <ul class="checklist mt-3">
                  @for (x of s.forWhom; track x) {
                    <li>
                      <app-icon name="check" /><span>{{ x }}</span>
                    </li>
                  }
                </ul>
                <hr />
                <div class="d-flex align-items-baseline gap-2">
                  <span class="price">{{ inr(s.price) }}</span
                  ><span class="price-meta">/ {{ s.duration }}</span>
                </div>
                <a
                  class="btn btn-primary w-100 mt-4"
                  routerLink="/book-online"
                  [queryParams]="{ service: s.slug }"
                  fragment="book"
                  >Book {{ s.name }} <app-icon name="arrow"
                /></a>
                <p class="small text-muted-rtb mt-3 mb-0">
                  Need a little guidance? Write to us at
                  <a [href]="'mailto:' + site.email">{{ site.email }}</a>.
                </p>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </section>
    <section class="section bg-green">
      <div class="container">
        <div class="section-head" appReveal>
          <p class="eyebrow">What happens next</p>
          <h2>From booking to your first session</h2>
        </div>
        <app-steps />
      </div>
    </section>
    <section class="section">
      <div class="container narrow">
        <div class="section-head" appReveal>
          <p class="eyebrow">Booking policy</p>
          <h2>Good to know</h2>
        </div>
        <app-faq-list [items]="policy" />
      </div>
    </section>
    <section class="section bg-cream">
      <div class="container">
        <div class="section-head" appReveal>
          <p class="eyebrow">Other services</p>
          <h2 class="h1">You might also consider</h2>
        </div>
        <div class="row g-4">
          @for (o of others(); track o.slug) {
            <div class="col-md-6">
              <article class="card h-100 card-link-hover position-relative" appReveal>
                <div class="card-body">
                  <div class="icon-tile"><app-icon [name]="o.icon" /></div>
                  <h3>
                    <a
                      class="stretched-link text-reset text-decoration-none"
                      [routerLink]="['/service-page', o.slug]"
                      >{{ o.name }}</a
                    >
                  </h3>
                  <p>{{ o.short }}</p>
                  <p class="mb-0">
                    <strong class="text-success-emphasis">{{ inr(o.price) }}</strong> ·
                    {{ o.duration }}
                  </p>
                </div>
              </article>
            </div>
          }
        </div>
      </div>
    </section>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ServicePage {
  readonly slug = input.required<string>();
  protected readonly s = computed(() => serviceBySlug(this.slug()));
  protected readonly others = computed(() => SERVICES.filter((o) => o.slug !== this.slug()));
  protected readonly policy = BOOKING_POLICY.map((p) => ({ q: p.title, a: [p.text] }));
  protected readonly site = SITE;
  protected readonly inr = inr;
  private readonly seo = inject(SeoService);
  constructor() {
    effect(() => {
      const s = this.s();
      const url = `${SITE.url}/book-online/?service=${s.slug}`;
      this.seo.set({
        path: `service-page/${s.slug}/`,
        title: `${s.name}: ${s.duration}, ${inr(s.price)}`,
        description: `${s.short} Online ${s.name.toLowerCase()} with Room to Breathe, ${s.duration}, ${inr(s.price)}.`,
        crumbs: [
          ['Services', 'book-online/'],
          [s.name, `service-page/${s.slug}/`],
        ],
        schema: [
          {
            '@context': 'https://schema.org',
            '@type': 'Service',
            name: s.name,
            serviceType: 'Psychological therapy',
            description: s.description.join(' '),
            provider: { '@id': `${SITE.url}/#practice` },
            areaServed: 'IN',
            availableChannel: { '@type': 'ServiceChannel', serviceUrl: url },
            offers: { '@type': 'Offer', price: s.price, priceCurrency: 'INR', url },
          },
        ],
      });
    });
  }
}
