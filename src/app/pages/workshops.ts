import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE } from '../data/content';
import { SeoService } from '../core/seo.service';
import { Icon } from '../shared/icon';
import { Reveal } from '../shared/reveal';
import { CtaBand, PageHero } from '../shared/sections';

const TOPIC = 'Workshops or corporate wellbeing';

// Group work and organisations. There is no calendar here on purpose: dates are
// arranged with each group, so every button leads to an enquiry.
@Component({
  selector: 'app-workshops',
  imports: [RouterLink, Icon, Reveal, CtaBand, PageHero],
  template: ` <app-page-hero
      [crumbs]="[['Workshops & organisations', 'workshops-and-corporate']]"
      eyebrow="Beyond one-to-one"
      heading="Workshops and wellbeing for groups"
      lead="Small-group workshops for the public, and mental health support for workplaces, colleges and schools. Run by our therapists, online or in Chennai."
    />
    <section class="section">
      <div class="container">
        <div class="section-head" appReveal>
          <p class="eyebrow">Workshops</p>
          <h2>Learn and practise together, in a small, safe group</h2>
          <p>
            Each workshop runs for 90 minutes to two hours with up to 15 people. They are
            educational and supportive, not group therapy, and nobody is asked to share more than
            they want to.
          </p>
        </div>
        <div class="row g-4">
          @for (w of workshops; track w.title) {
            <div class="col-md-6 col-lg-3" appReveal>
              <article class="card h-100">
                <div class="card-body">
                  <div class="icon-tile mb-3"><app-icon [name]="w.icon" /></div>
                  <h3 class="h5">{{ w.title }}</h3>
                  <p class="small mb-0">{{ w.text }}</p>
                </div>
              </article>
            </div>
          }
        </div>
        <p class="mt-4 mb-0">
          New dates are shared on WhatsApp and Instagram.
          <a routerLink="/contact-us" [queryParams]="{ topic }">Register your interest</a> and we
          will let you know when the next one opens.
        </p>
      </div>
    </section>
    <section class="section bg-sage">
      <div class="container">
        <div class="section-head" appReveal>
          <p class="eyebrow">For organisations</p>
          <h2>Support your people's mental health</h2>
          <p>
            For companies, startups, colleges and schools in Chennai and across India. We shape each
            programme around your team's size, needs and budget.
          </p>
        </div>
        <div class="row g-4">
          @for (o of offers; track o.title) {
            <div class="col-md-6" appReveal>
              <article class="card h-100">
                <div class="card-body p-4">
                  <h3 class="h5">{{ o.title }}</h3>
                  <p class="small">{{ o.text }}</p>
                  <ul class="checklist mb-0">
                    @for (p of o.points; track p) {
                      <li>
                        <app-icon name="check" /><span>{{ p }}</span>
                      </li>
                    }
                  </ul>
                </div>
              </article>
            </div>
          }
        </div>
        <div class="card card-soft mt-4" appReveal>
          <div class="card-body p-4">
            <h3 class="h5">Confidentiality comes first</h3>
            <p class="mb-0">
              When staff or students see us one-to-one, what they share stays between them and the
              therapist. Organisations receive only anonymous numbers, such as how many sessions
              were used, never names or content. The only exception is a serious risk to someone's
              safety, as set out in our <a routerLink="/consent">consent to therapy</a>.
            </p>
          </div>
        </div>
        <div class="d-flex flex-wrap gap-3 mt-4">
          <a class="btn btn-primary" routerLink="/contact-us" [queryParams]="{ topic }"
            >Talk to us about your team <app-icon name="arrow"
          /></a>
          <a class="btn btn-outline-primary" [href]="'mailto:' + email">Email us</a>
        </div>
      </div>
    </section>
    <app-cta-band
      heading="Looking for support for yourself?"
      text="Book a one-to-one session, or start with a free discovery call."
    />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkshopsPage {
  protected readonly topic = TOPIC;
  protected readonly email = SITE.email;
  protected readonly workshops = [
    {
      icon: 'wind',
      title: 'Managing stress and anxiety',
      text: 'What stress does to the body and mind, and practical tools to calm it: breathing, grounding and catching anxious thoughts.',
    },
    {
      icon: 'briefcase',
      title: 'Preventing burnout',
      text: 'Spotting the early signs, setting boundaries at work and building recovery into a busy week.',
    },
    {
      icon: 'users',
      title: 'Parenting teenagers',
      text: 'Understanding the teenage brain, talking so teens listen, and supporting them through exams, screens and friendships.',
    },
    {
      icon: 'candle',
      title: 'Living with loss',
      text: 'A gentle space to understand grief, find ways to cope and feel less alone, for any kind of loss.',
    },
  ];
  protected readonly offers = [
    {
      title: 'Talks and workshops',
      text: 'Interactive sessions for teams of any size, in person or online.',
      points: [
        'Stress, burnout and work-life balance',
        'Mental health awareness and reducing stigma',
        'Exam stress and study habits for students',
        'Topics planned with your HR or wellbeing team',
      ],
    },
    {
      title: 'Confidential counselling for staff',
      text: 'Your people book one-to-one sessions directly with us, paid from a block of sessions you buy in advance.',
      points: [
        'Same therapists and care as our private clients',
        'Online across India, or in person in Chennai',
        'Sessions in English, Tamil or Hindi',
        'Anonymous usage reports, never names',
      ],
    },
    {
      title: 'Training for managers',
      text: 'Helping managers notice when someone is struggling and respond with care.',
      points: [
        'Starting a caring conversation',
        'Responding when someone mentions self-harm',
        'Knowing when and where to refer',
        'Looking after your own wellbeing as a manager',
      ],
    },
    {
      title: 'Support after a difficult event',
      text: 'When a team faces a loss, an accident or another distressing event.',
      points: [
        'Group sessions to talk and steady the team',
        'One-to-one support for those most affected',
        'Guidance for leaders on what to say and do',
        'Arranged quickly, around your team',
      ],
    },
  ];

  constructor() {
    inject(SeoService).set({
      path: 'workshops-and-corporate/',
      title: 'Workshops & Corporate Wellbeing',
      crumbs: [['Workshops & organisations', 'workshops-and-corporate/']],
      description:
        'Mental health workshops for the public and wellbeing programmes for companies, colleges and schools in Chennai and online: talks, staff counselling and manager training.',
    });
  }
}
