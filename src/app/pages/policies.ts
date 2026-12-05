import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BOOKING_POLICY, CONSENT, CONSENT_VERSION, SITE } from '../data/content';
import { SeoService } from '../core/seo.service';
import { Icon } from '../shared/icon';
import { PageHero } from '../shared/sections';
import { Reveal } from '../shared/reveal';

@Component({
  selector: 'app-booking-policy',
  imports: [PageHero],
  template: ` <app-page-hero
      [crumbs]="[['Booking policy', 'booking-policy']]"
      eyebrow="Policies"
      heading="Booking policy"
      lead="At Room to Breathe, we value your time and commitment to the therapeutic process. To ensure a smooth and respectful experience for both clients and therapists, please review these guidelines before confirming your appointment."
    />
    <section class="section">
      <div class="container narrow prose">
        @for (p of policy; track p.title) {
          <h2>{{ p.title }}</h2>
          <p>{{ p.text }}</p>
        }
        <p class="note">
          Thank you for your understanding and cooperation. We appreciate the trust you place in
          Room to Breathe and look forward to supporting you in your journey.
        </p>
      </div>
    </section>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookingPolicyPage {
  protected readonly policy = BOOKING_POLICY;
  constructor() {
    inject(SeoService).set({
      path: 'booking-policy/',
      title: 'Booking Policy',
      crumbs: [['Booking policy', 'booking-policy/']],
      description:
        'Room to Breathe booking policy: payment and confirmation, rescheduling, cancellations, late arrivals and refunds for online therapy sessions.',
    });
  }
}

@Component({
  selector: 'app-consent',
  imports: [PageHero],
  template: ` <app-page-hero
      [crumbs]="[['Consent to therapy', 'consent']]"
      eyebrow="Policies"
      heading="Consent to therapy"
      lead="Before your first session, please read how therapy works with us, what stays confidential and what we ask of you. You agree to this when you book."
    />
    <section class="section">
      <div class="container narrow prose">
        @for (p of items; track p.title) {
          <h2>{{ p.title }}</h2>
          <p>{{ p.text }}</p>
        }
        <p class="note">
          Version {{ version }}. Questions about any of this are welcome: write to
          <a [href]="'mailto:' + email">{{ email }}</a> or ask in your first session.
        </p>
      </div>
    </section>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConsentPage {
  protected readonly items = CONSENT;
  protected readonly version = CONSENT_VERSION;
  protected readonly email = SITE.email;
  constructor() {
    inject(SeoService).set({
      path: 'consent/',
      title: 'Consent to Therapy',
      crumbs: [['Consent to therapy', 'consent/']],
      description:
        'How therapy works at Room to Breathe: confidentiality and its limits, online and in-person sessions, young clients, emergency contacts and your data rights.',
    });
  }
}

@Component({
  selector: 'app-privacy',
  imports: [PageHero],
  template: ` <app-page-hero
      [crumbs]="[['Privacy policy', 'privacy-policy']]"
      eyebrow="Policies"
      heading="Privacy policy"
      lead="How we collect, use and protect your personal information."
    />
    <section class="section">
      <div class="container narrow prose">
        <p>
          <em
            >Last updated: December 2026. This policy should be reviewed by a qualified legal
            adviser before publication.</em
          >
        </p>
        <h2>Who we are</h2>
        <p>
          Room to Breathe is an online psychological therapy practice based in {{ site.city }},
          {{ site.country }}. You can contact us about privacy at
          <a [href]="'mailto:' + site.email">{{ site.email }}</a>.
        </p>
        <h2>What we collect</h2>
        <ul>
          <li>Contact details you give us, such as name, email and phone number.</li>
          <li>
            Information you share in forms, the assessment or sessions, which may include sensitive
            information about your health and well-being.
          </li>
          <li>
            Booking and payment records. Payments are processed by Razorpay; card and UPI details
            are handled by Razorpay and are never stored by us.
          </li>
          <li>
            If you accept analytics cookies: which pages are visited and roughly where visitors came
            from (for example Google or Instagram), counted without your name or anything you type.
          </li>
        </ul>
        <h2>How we use it</h2>
        <p>
          We use your information only to respond to enquiries, arrange and provide therapy, manage
          bookings and payments, and meet our legal and professional obligations. We never sell your
          data or use it for advertising.
        </p>
        <h2 id="cookies">Cookies and analytics</h2>
        <p>
          The website works without any analytics. When you first visit we ask whether we may count
          your visit. If you say no, nothing is recorded. If you accept, we store a small note in
          your browser so we count you once per visit, and we add up page views, where visits came
          from and how many people start and finish a booking. We use this only to improve the
          website. You can change your choice at any time with "Cookie settings" at the bottom of
          every page.
        </p>
        <h2>Confidentiality</h2>
        <p>
          Everything you share in therapy is confidential. We will only share information without
          consent where there is a serious risk of harm to you or others, or where required by law.
        </p>
        <h2>How we protect it</h2>
        <p>
          Sessions take place over secure video. Records are stored with access controls and kept
          only as long as needed for care, professional and legal requirements.
        </p>
        <h2>Your rights</h2>
        <p>
          In line with India's Digital Personal Data Protection Act, 2023, you may ask to access,
          correct or erase your personal data, or withdraw consent, by writing to us. We will
          respond within a reasonable time.
        </p>
        <h2>Changes</h2>
        <p>
          We may update this policy from time to time. The latest version will always be on this
          page.
        </p>
      </div>
    </section>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrivacyPage {
  protected readonly site = SITE;
  constructor() {
    inject(SeoService).set({
      path: 'privacy-policy/',
      title: 'Privacy Policy',
      crumbs: [['Privacy policy', 'privacy-policy/']],
      description:
        'How Room to Breathe collects, uses and protects your personal information, in line with the Digital Personal Data Protection Act, 2023.',
    });
  }
}

@Component({
  selector: 'app-careers',
  imports: [Icon, Reveal, PageHero],
  template: ` <app-page-hero
      [crumbs]="[['Careers', 'careers']]"
      eyebrow="Careers"
      heading="Join a practice built on care"
      lead="We're always glad to hear from compassionate, qualified mental health professionals who share our values of warmth, trust and respect."
    />
    <section class="section">
      <div class="container">
        <div class="row g-5 align-items-start">
          <div class="col-lg-6" appReveal>
            <h2>Who we'd love to hear from</h2>
            <ul class="checklist">
              @for (x of wants; track x) {
                <li>
                  <app-icon name="check" /><span>{{ x }}</span>
                </li>
              }
            </ul>
          </div>
          <div class="col-lg-6" appReveal>
            <div class="card card-soft">
              <div class="card-body p-4">
                <h3>How to apply</h3>
                <p>
                  Send your CV and a short note about your therapeutic approach and areas of
                  interest to <a [href]="mail">{{ site.email }}</a>.
                </p>
                <p>
                  We review every application and will be in touch if there is a suitable opening.
                </p>
                <a class="btn btn-primary" [href]="mail"
                  >Email your application <app-icon name="arrow"
                /></a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CareersPage {
  protected readonly site = SITE;
  protected readonly mail = `mailto:${SITE.email}?subject=Careers%20at%20Room%20to%20Breathe`;
  protected readonly wants = [
    "Counselling or clinical psychologists with a relevant Master's degree",
    'RCI registration where applicable',
    'Experience providing online therapy',
    'A collaborative, evidence-informed and culturally sensitive approach',
    'Commitment to regular supervision and ongoing learning',
  ];
  constructor() {
    inject(SeoService).set({
      path: 'careers/',
      title: 'Careers',
      crumbs: [['Careers', 'careers/']],
      description:
        'Careers at Room to Breathe. We welcome applications from qualified, compassionate counselling and clinical psychologists.',
    });
  }
}

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: ` <section class="hero">
    <div class="container narrow text-center py-5">
      <p class="eyebrow">Page not found</p>
      <h1>Let's find you a <em>calmer</em> path.</h1>
      <p class="lead mx-auto">
        The page you're looking for may have moved. Here are some places to start.
      </p>
      <div class="d-flex flex-wrap gap-2 justify-content-center mt-4">
        <a class="btn btn-primary" routerLink="/">Go home</a>
        <a class="btn btn-outline-primary" routerLink="/book-online">Book a session</a>
        <a class="btn btn-outline-primary" routerLink="/concerns">Explore concerns</a>
      </div>
    </div>
  </section>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundPage {
  constructor() {
    inject(SeoService).set({
      path: '404/',
      title: 'Page not found',
      description: 'This page could not be found.',
      noindex: true,
    });
  }
}
