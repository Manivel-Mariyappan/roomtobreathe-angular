import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SeoService } from '../core/seo.service';
import { Breathing } from '../shared/breathing';
import { Icon } from '../shared/icon';
import { Reveal } from '../shared/reveal';
import { CtaBand, PageHero } from '../shared/sections';

@Component({
  selector: 'app-resources',
  imports: [RouterLink, Breathing, Icon, Reveal, CtaBand, PageHero],
  template: ` <app-page-hero
      [crumbs]="[['Resources', 'blogs-resources']]"
      eyebrow="Blogs & resources"
      heading="Small tools for difficult moments"
      lead="Practical, therapist-informed exercises you can use any time. They are not a substitute for therapy, but they can help you find a little steadiness."
    />
    <section class="section">
      <div class="container">
        <h2 class="visually-hidden">Guided breathing exercise</h2>
        <div class="row align-items-center g-5">
          <div class="col-lg-6"><app-breathing heading="Guided breathing" /></div>
          <div class="col-lg-6" appReveal>
            <p class="eyebrow">Breathing exercise</p>
            <h2>Settle your nervous system in a minute or two</h2>
            <p class="lead mt-3">
              Lengthening your out-breath activates the body's natural calming response. Choose a
              pattern and follow the circle.
            </p>
            <ul class="checklist">
              <li>
                <app-icon name="check" /><span
                  ><strong>Calm (4–6):</strong> an everyday reset for stress.</span
                >
              </li>
              <li>
                <app-icon name="check" /><span
                  ><strong>Box (4–4–4–4):</strong> steadying focus before a difficult moment.</span
                >
              </li>
              <li>
                <app-icon name="check" /><span
                  ><strong>4–7–8:</strong> slowing down before sleep.</span
                >
              </li>
            </ul>
            <p class="small text-muted-rtb">
              If you feel light-headed, return to your natural breathing.
            </p>
          </div>
        </div>
      </div>
    </section>
    <section class="section pt-0">
      <div class="container narrow">
        <a
          class="card card-link-hover text-decoration-none"
          routerLink="/self-help-worksheets"
          appReveal
        >
          <div class="card-body p-4 d-flex flex-wrap align-items-center gap-3">
            <div class="icon-tile m-0"><app-icon name="book" /></div>
            <div class="flex-grow-1">
              <h2 class="h5 mb-1">Free self-help worksheets</h2>
              <p class="mb-0 small">
                A thought record, a mood and sleep tracker, a grounding card and a personal safety
                plan. Print them or save as PDF.
              </p>
            </div>
            <span class="link-arrow">Open <app-icon name="arrow" /></span>
          </div>
        </a>
      </div>
    </section>
    <section class="section bg-cream">
      <div class="container narrow">
        <div class="section-head" appReveal>
          <p class="eyebrow">Self-care guides</p>
          <h2>Gentle practices to try</h2>
        </div>
        <div class="accordion">
          @for (g of guides; track g.title; let i = $index) {
            <div class="accordion-item">
              <h3 class="accordion-header m-0">
                <button
                  class="accordion-button"
                  type="button"
                  [class.collapsed]="open() !== i"
                  (click)="open.set(open() === i ? -1 : i)"
                  [attr.aria-expanded]="open() === i"
                >
                  {{ g.title }}
                </button>
              </h3>
              <div class="accordion-collapse collapse" [class.show]="open() === i">
                <div class="accordion-body">
                  <p class="text-muted-rtb">{{ g.sub }}</p>
                  <ul class="checklist mb-0">
                    @for (p of g.points; track p) {
                      <li>
                        <app-icon name="check" /><span>{{ p }}</span>
                      </li>
                    }
                  </ul>
                </div>
              </div>
            </div>
          }
        </div>
      </div>
    </section>
    <section class="section">
      <div class="container">
        <div class="section-head" appReveal>
          <p class="eyebrow">Urgent support</p>
          <h2>If you need help right now</h2>
          <p>
            Room to Breathe is not an emergency service. These free services are available around
            the clock.
          </p>
        </div>
        <div class="row g-4">
          <div class="col-md-6">
            <div class="card h-100" appReveal>
              <div class="card-body">
                <div class="icon-tile"><app-icon name="phone" /></div>
                <h3>Tele-MANAS (Govt. of India)</h3>
                <p><a href="tel:14416" class="fs-4 fw-semibold">14416 or 1-800-891-4416</a></p>
                <p class="mb-0">Free, 24×7, in multiple Indian languages</p>
              </div>
            </div>
          </div>
          <div class="col-md-6">
            <div class="card h-100" appReveal>
              <div class="card-body">
                <div class="icon-tile"><app-icon name="phone" /></div>
                <h3>Emergency services</h3>
                <p><a href="tel:112" class="fs-4 fw-semibold">112</a></p>
                <p class="mb-0">Police, ambulance and fire, anywhere in India</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
    <app-cta-band
      heading="Ready for more than a quick tool?"
      text="Therapy offers a consistent space to understand what's happening and to build lasting change."
    />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResourcesPage {
  protected readonly open = signal(-1);
  protected readonly guides = [
    {
      title: 'Grounding with 5-4-3-2-1',
      sub: 'When anxiety rises, bring yourself back to the present using your senses.',
      points: [
        'Notice 5 things you can see.',
        'Notice 4 things you can touch, and feel their texture.',
        'Notice 3 things you can hear.',
        'Notice 2 things you can smell.',
        'Notice 1 thing you can taste.',
        'Then take one slow breath, longer on the out-breath.',
      ],
    },
    {
      title: 'A gentle wind-down for better sleep',
      sub: "Small, consistent habits help your mind and body learn when it's time to rest.",
      points: [
        'Keep a similar sleep and wake time, even on weekends.',
        'Dim screens and lights for the last 30–60 minutes of the day.',
        "Write down tomorrow's worries so they're held on paper, not in your head.",
        "If you can't sleep after about 20 minutes, get up and do something calm until you feel sleepy.",
        'Limit caffeine after early afternoon.',
      ],
    },
    {
      title: "How to know it's time to talk to someone",
      sub: "There's no threshold you need to reach, but these signs suggest support could help.",
      points: [
        'Difficult feelings have lasted more than two weeks.',
        'Sleep, appetite, work or relationships are being affected.',
        "You're relying on avoidance, alcohol or other habits to cope.",
        'People close to you have noticed a change.',
        "You simply want to understand yourself better. That's reason enough.",
      ],
    },
    {
      title: 'Journal prompts for a heavy day',
      sub: 'Writing can help untangle thoughts. Choose one prompt and write for five minutes.',
      points: [
        'What am I feeling right now, and where do I notice it in my body?',
        'What would I say to a friend feeling this way?',
        'What is one small thing that might help in the next hour?',
        'What do I need more of, and less of, this week?',
        'What is something, however small, that went okay today?',
      ],
    },
  ];
  constructor() {
    inject(SeoService).set({
      path: 'blogs-resources/',
      title: 'Blogs & Resources',
      crumbs: [['Resources', 'blogs-resources/']],
      description:
        'Free self-care tools from Room to Breathe: guided breathing, grounding, sleep and journaling guides, plus urgent helplines in India.',
    });
  }
}
