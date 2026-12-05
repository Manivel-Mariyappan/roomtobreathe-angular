import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FAQS, SITE } from '../data/content';
import { SeoService } from '../core/seo.service';
import { FaqList, PageHero } from '../shared/sections';
import { Reveal } from '../shared/reveal';

@Component({
  selector: 'app-faq',
  imports: [RouterLink, Reveal, FaqList, PageHero],
  template: ` <app-page-hero
      [crumbs]="[['FAQ', 'faq']]"
      eyebrow="Frequently asked questions"
      heading="Answers, before you begin"
      lead="If you can't find what you're looking for, write to us. We are always happy to help."
    />
    <section class="section">
      <div class="container narrow">
        <h2 class="visually-hidden">Questions and answers</h2>
        <app-faq-list [items]="faqs" />
        <div class="card card-soft mt-4 text-center" appReveal>
          <div class="card-body p-4">
            <h2 class="h3">Still have a question?</h2>
            <p>
              Write to us at <a [href]="'mailto:' + site.email">{{ site.email }}</a> and we'll get
              back to you as soon as we can.
            </p>
            <a class="btn btn-primary" routerLink="/contact-us">Contact us</a>
          </div>
        </div>
      </div>
    </section>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FaqPage {
  protected readonly faqs = FAQS;
  protected readonly site = SITE;
  constructor() {
    inject(SeoService).set({
      path: 'faq/',
      title: 'FAQ',
      crumbs: [['FAQ', 'faq/']],
      description:
        'Answers to common questions about online therapy at Room to Breathe: fees, sessions, confidentiality, booking, rescheduling and more.',
      schema: [
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: FAQS.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a.join(' ') },
          })),
        },
      ],
    });
  }
}
