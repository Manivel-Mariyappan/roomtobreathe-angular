import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BOOKING_POLICY, MODE_LABELS } from '../data/content';
import { Catalog } from '../core/catalog';
import { SeoService } from '../core/seo.service';
import { BookingWizard } from '../shared/booking';
import { Icon } from '../shared/icon';
import { Reveal } from '../shared/reveal';
import { CrisisBox, CtaBand, FaqList, PageHero } from '../shared/sections';
import { fee, inr } from '../shared/util';

@Component({
  selector: 'app-book',
  imports: [RouterLink, BookingWizard, Icon, Reveal, CrisisBox, CtaBand, FaqList, PageHero],
  template: ` <app-page-hero
      [crumbs]="[['Book a session', 'book-online']]"
      eyebrow="Services & booking"
      heading="Book your session online"
      [lead]="lead()"
    />
    <section class="section pt-5">
      <div class="container" style="max-width:920px">
        <h2 class="visually-hidden">Book online</h2>
        <app-booking />
        <p class="text-center text-muted-rtb small mt-4">
          Prefer to talk first? <a routerLink="/contact-us">Contact us</a> or
          <a routerLink="/take-an-assessment">take the assessment</a>.
        </p>
        <div class="mt-4"><app-crisis-box /></div>
      </div>
    </section>
    <section class="section bg-cream">
      <div class="container">
        <div class="section-head" appReveal>
          <p class="eyebrow">Compare</p>
          <h2>Services at a glance</h2>
        </div>
        <div class="card overflow-hidden" appReveal>
          <div class="table-responsive">
            <table class="table compare align-middle">
              <thead>
                <tr>
                  <th scope="col"><span class="visually-hidden">Feature</span></th>
                  @for (s of services(); track s.slug) {
                    <th scope="col">{{ s.name }}</th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (r of rows(); track r[0]) {
                  <tr>
                    <th scope="row">{{ r[0] }}</th>
                    @for (x of r.slice(1); track $index) {
                      <td>{{ x }}</td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
        <p class="text-muted-rtb mt-4">
          Not sure which to choose? <a routerLink="/take-an-assessment">Take the assessment</a> for
          a suggested starting point, or <a routerLink="/contact-us">ask us</a>.
        </p>
        <div class="card card-soft" appReveal>
          <div class="card-body p-4">
            <h3 class="h5">Reduced fees</h3>
            <p class="mb-0">
              Cost shouldn't stop anyone from getting support. We keep a limited number of
              reduced-fee places for students, people between jobs, senior citizens and anyone
              facing financial difficulty.
              <a routerLink="/contact-us" [queryParams]="{ topic: 'Reduced fee (concession)' }"
                >Ask us in confidence</a
              >.
            </p>
          </div>
        </div>
      </div>
    </section>
    <section class="section">
      <div class="container narrow">
        <div class="section-head" appReveal>
          <p class="eyebrow">Before you book</p>
          <h2>Booking policy, in brief</h2>
        </div>
        <app-faq-list [items]="policy" />
        <p class="mt-4">
          <a class="link-arrow" routerLink="/booking-policy"
            >Read the full booking policy <app-icon name="arrow"
          /></a>
        </p>
      </div>
    </section>
    <app-cta-band
      heading="Questions before you book?"
      text="Write to us and we'll gladly help you choose the right starting point."
    />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookPage {
  private readonly catalog = inject(Catalog);
  protected readonly services = this.catalog.services;
  protected readonly lead = computed(() =>
    this.catalog.offersInPerson()
      ? `Choose a session, pick online or in person (${this.catalog.inPerson().location}), and a time that suits you. It takes a few minutes.`
      : 'Choose a session, pick a time that suits you and confirm in a few minutes. All sessions are held online.',
  );
  protected readonly policy = BOOKING_POLICY.map((p) => ({ q: p.title, a: [p.text] }));
  protected readonly rows = computed(() => {
    const list = this.services();
    return [
      ['In short', ...list.map((s) => s.short)],
      ['Length', ...list.map((s) => `${s.minutes} minutes`)],
      ['Fee', ...list.map((s) => fee(s.price))],
      ['Format', ...list.map((s) => s.modes.map((m) => MODE_LABELS[m]).join(' or '))],
      [
        'Therapists',
        ...list.map(
          (s) =>
            this.catalog
              .therapistsFor(s.slug)
              .map((t) => t.name)
              .join(', ') || '-',
        ),
      ],
    ];
  });
  constructor() {
    inject(SeoService).set({
      path: 'book-online/',
      title: 'Book a Session: Services & Fees',
      crumbs: [['Book a session', 'book-online/']],
      description:
        'Book therapy with Room to Breathe, online or in person in Chennai. Individual Therapy ₹2,000, Couple Therapy ₹3,000, Quick Clarity Connect ₹1,500. Pick your time online.',
    });
  }
}
