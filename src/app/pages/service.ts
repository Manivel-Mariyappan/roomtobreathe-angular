import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BOOKING_POLICY, MODE_LABELS, SITE } from '../data/content';
import { Catalog } from '../core/catalog';
import { SeoService } from '../core/seo.service';
import { Icon } from '../shared/icon';
import { Reveal } from '../shared/reveal';
import { FaqList, PageHero, Steps } from '../shared/sections';
import { inr } from '../shared/util';

@Component({
  selector: 'app-service',
  imports: [RouterLink, Icon, Reveal, FaqList, PageHero, Steps],
  template: ` @let s = this.s();
    @if (!s) {
      <app-page-hero
        [crumbs]="[['Services', 'book-online']]"
        eyebrow="Service"
        heading="This service isn't available"
        lead="It may have been renamed or is no longer offered. Have a look at our current sessions."
      >
        <a class="btn btn-primary mt-4" routerLink="/book-online"
          >See all sessions <app-icon name="arrow"
        /></a>
      </app-page-hero>
    } @else {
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
          <span class="pill"><app-icon name="clock" /> {{ s.duration }}</span>
          @for (m of s.modes; track m) {
            <span class="pill"
              ><app-icon [name]="m === 'online' ? 'video' : 'pin'" />
              {{
                m === 'online' ? modeLabels[m] : modeLabels[m] + ', ' + catalog.inPerson().location
              }}</span
            >
          }
          <span class="pill">{{ inr(s.price) }} per session</span>
        </div>
        <div class="d-flex flex-wrap gap-3 mt-4">
          <a
            class="btn btn-accent"
            routerLink="/book-online"
            [queryParams]="{ service: s.slug }"
            fragment="book"
            >Book now · {{ inr(s.price) }} <app-icon name="arrow"
          /></a>
          <a class="btn btn-outline-primary" [href]="waAsk()" target="_blank" rel="noopener"
            ><app-icon name="whatsapp" /> Ask on WhatsApp</a
          >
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
                    <span class="price">{{ inr(s.price) }}</span><span class="price-meta"
                      >/ {{ s.duration }}</span
                    >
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
      @if (team().length) {
        <section class="section pt-0">
          <div class="container">
            <div class="section-head" appReveal>
              <p class="eyebrow">Who you can see</p>
              <h2>Therapists for {{ s.name }}</h2>
            </div>
            <div class="row g-4">
              @for (t of team(); track t.id) {
                <div class="col-md-6 col-lg-4">
                  <article class="card h-100" appReveal>
                    <div class="card-body">
                      <div class="d-flex align-items-center gap-3 mb-3">
                        <span class="avatar-initial" aria-hidden="true">{{
                          t.name.charAt(0)
                        }}</span>
                        <div>
                          <h3 class="h5 mb-0">{{ t.name }}</h3>
                          <p class="small text-muted-rtb mb-0">{{ t.role }}</p>
                        </div>
                      </div>
                      <p class="small mb-3">{{ t.bio[0] }}</p>
                      <div class="d-flex flex-wrap gap-2">
                        @for (m of t.modes; track m) {
                          @if (s.modes.includes(m)) {
                            <span class="pill pill-sm">{{ modeLabels[m] }}</span>
                          }
                        }
                        @if (t.languages.length) {
                          <span class="pill pill-sm">{{ t.languages.join(', ') }}</span>
                        }
                      </div>
                    </div>
                  </article>
                </div>
              }
            </div>
          </div>
        </section>
      }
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
      </section>
    }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ServicePage {
  readonly slug = input.required<string>();
  protected readonly catalog = inject(Catalog);
  protected readonly modeLabels = MODE_LABELS;
  protected readonly s = computed(() => {
    const s = this.catalog.service(this.slug());
    return s?.active ? s : undefined;
  });
  protected readonly others = computed(() =>
    this.catalog.services().filter((o) => o.slug !== this.slug()),
  );
  protected readonly team = computed(() => this.catalog.therapistsFor(this.slug()));
  protected readonly waAsk = computed(
    () =>
      `https://wa.me/${SITE.whatsapp}?text=` +
      encodeURIComponent(
        `Hello Room to Breathe, I have a question about ${this.s()?.name ?? 'your services'}.`,
      ),
  );
  protected readonly policy = BOOKING_POLICY.map((p) => ({ q: p.title, a: [p.text] }));
  protected readonly site = SITE;
  protected readonly inr = inr;
  private readonly seo = inject(SeoService);
  constructor() {
    effect(() => {
      const s = this.s();
      if (!s) {
        this.seo.set({
          path: `service-page/${this.slug()}/`,
          title: 'Service not found',
          description: 'This service is not available.',
          noindex: true,
        });
        return;
      }
      const url = `${SITE.url}/book-online/?service=${s.slug}`;
      this.seo.set({
        path: `service-page/${s.slug}/`,
        title: `${s.name}: ${s.duration}, ${inr(s.price)}`,
        description: `${s.short} ${s.name} with Room to Breathe, ${s.modes.includes('in_person') ? 'online or in person in Chennai' : 'online'}, ${s.duration}, ${inr(s.price)}.`,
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
