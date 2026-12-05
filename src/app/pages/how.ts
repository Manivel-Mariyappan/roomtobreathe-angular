import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FAQS } from '../data/content';
import { SeoService } from '../core/seo.service';
import { Icon } from '../shared/icon';
import { Reveal } from '../shared/reveal';
import { CtaBand, FaqList, PageHero, Steps } from '../shared/sections';

@Component({
  selector: 'app-how',
  imports: [Icon, Reveal, CtaBand, FaqList, PageHero, Steps],
  template: ` <app-page-hero
      [crumbs]="[['How therapy works', 'how-therapy-works']]"
      eyebrow="How therapy works"
      heading="Simple to begin. Yours to shape."
      lead="Starting therapy can feel like a big step. Here's exactly what to expect, from the first message to ongoing sessions."
    />
    <section class="section">
      <div class="container">
        <h2 class="visually-hidden">Three steps to begin</h2>
        <app-steps />
      </div>
    </section>
    <section class="section bg-cream">
      <div class="container">
        <div class="row g-5">
          <div class="col-lg-5" appReveal>
            <p class="eyebrow">Your first session</p>
            <h2>What we'll talk about</h2>
            <p class="lead mt-3">
              The first session is about getting to know each other. There's no pressure to share
              more than you're comfortable with, and no right or wrong way to begin.
            </p>
          </div>
          <div class="col-lg-7" appReveal>
            <ol class="help-list">
              @for (x of first; track x) {
                <li>
                  <span>{{ x }}</span>
                </li>
              }
            </ol>
          </div>
        </div>
      </div>
    </section>
    <section class="section">
      <div class="container">
        <div class="row g-5">
          <div class="col-lg-5" appReveal>
            <p class="eyebrow">Getting ready</p>
            <h2>Preparing for an online session</h2>
            <p class="lead mt-3">A few small steps help your session feel calm and private.</p>
          </div>
          <div class="col-lg-7" appReveal>
            <ul class="checklist">
              @for (x of prep; track x) {
                <li>
                  <app-icon name="check" /><span>{{ x }}</span>
                </li>
              }
            </ul>
          </div>
        </div>
      </div>
    </section>
    <section class="section bg-green">
      <div class="container">
        <div class="row g-4">
          @for (c of pillars; track c.title) {
            <div class="col-md-4">
              <div class="card card-dark h-100" appReveal>
                <div class="card-body">
                  <div class="icon-tile"><app-icon [name]="c.icon" /></div>
                  <h3>{{ c.title }}</h3>
                  <p class="mb-0">{{ c.text }}</p>
                </div>
              </div>
            </div>
          }
        </div>
      </div>
    </section>
    <section class="section">
      <div class="container narrow">
        <div class="section-head" appReveal>
          <p class="eyebrow">Questions</p>
          <h2>Common questions</h2>
        </div>
        <app-faq-list [items]="faqs" />
      </div>
    </section>
    <app-cta-band />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HowPage {
  protected readonly faqs = FAQS.slice(0, 7);
  protected readonly first = [
    'What brings you to therapy, and what you hope might change',
    'A little about your background, relationships and daily life',
    'How confidentiality works, and its limits',
    'Initial goals, and how often you would like to meet',
    'Any questions you have about the process',
  ];
  protected readonly prep = [
    "Find a private, quiet space where you won't be overheard or interrupted.",
    'Use headphones if you can, for privacy and clearer sound.',
    'Check your internet connection and camera a few minutes before.',
    'Keep water, tissues and something to write with nearby.',
    "Think about what you'd like to talk about, though it's fine if you don't know yet.",
    'Give yourself a few quiet minutes afterwards, if possible.',
  ];
  protected readonly pillars = [
    {
      icon: 'lock',
      title: 'Confidential',
      text: 'What you share stays private, with only the legal and safety limits explained to you at the start.',
    },
    {
      icon: 'calendar',
      title: 'Flexible',
      text: 'Weekly or fortnightly sessions, reviewed together. You can pause or stop at any time.',
    },
    {
      icon: 'compass',
      title: 'Collaborative',
      text: 'Goals are set together and revisited, so therapy stays focused on what matters to you.',
    },
  ];
  constructor() {
    const seo = inject(SeoService);
    seo.set({
      path: 'how-therapy-works/',
      title: 'How Therapy Works',
      crumbs: [['How therapy works', 'how-therapy-works/']],
      description:
        'What to expect from online therapy at Room to Breathe: reaching out, your first session, preparing for video sessions and confidentiality.',
      schema: [
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: this.faqs.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a.join(' ') },
          })),
        },
      ],
    });
  }
}
