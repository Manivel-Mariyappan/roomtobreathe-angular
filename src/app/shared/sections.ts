import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONCERNS, MODE_LABELS, SITE } from '../data/content';
import { Catalog } from '../core/catalog';
import { Faq } from '../data/models';
import { Icon } from './icon';
import { Reveal } from './reveal';
import { fee, inr } from './util';

@Component({
  selector: 'app-page-hero',
  imports: [RouterLink, Icon],
  template: ` <section class="page-hero">
    <div class="container position-relative" style="z-index:1">
      <nav aria-label="Breadcrumb">
        <ol class="breadcrumb">
          <li class="breadcrumb-item"><a routerLink="/">Home</a></li>
          @for (c of crumbs(); track c[1]; let last = $last) {
            @if (last) {
              <li class="breadcrumb-item active" aria-current="page">{{ c[0] }}</li>
            } @else {
              <li class="breadcrumb-item">
                <a [routerLink]="'/' + c[1]">{{ c[0] }}</a>
              </li>
            }
          }
        </ol>
      </nav>
      @if (icon()) {
        <div class="page-hero-icon"><app-icon [name]="icon()" /></div>
      }
      <p class="eyebrow">{{ eyebrow() }}</p>
      <h1>{{ heading() }}</h1>
      @if (lead()) {
        <p class="lead mt-3">{{ lead() }}</p>
      }
      <ng-content />
    </div>
  </section>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHero {
  readonly crumbs = input<[string, string][]>([]);
  readonly eyebrow = input('');
  readonly heading = input.required<string>();
  readonly lead = input('');
  readonly icon = input('');
}

@Component({
  selector: 'app-cta-band',
  imports: [RouterLink, Icon, Reveal],
  template: ` <section class="section-tight">
    <div class="container">
      <div class="cta-band row g-4 align-items-center mx-0" appReveal>
        <div class="col-lg-8 ps-0">
          <h2>{{ heading() }}</h2>
          <p>{{ text() }}</p>
        </div>
        <div class="col-lg-4 d-grid gap-2 pe-0">
          <a class="btn btn-light" routerLink="/book-online" fragment="book"
            >Book a session <app-icon name="arrow"
          /></a>
          <a class="btn btn-outline-light" routerLink="/take-an-assessment">Take the assessment</a>
        </div>
      </div>
    </div>
  </section>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CtaBand {
  readonly heading = input("Whenever you're ready, we're here.");
  readonly text = input(
    'Book a session online in a few minutes, or take our short assessment so your first conversation can focus on what matters most to you.',
  );
}

@Component({
  selector: 'app-crisis-box',
  imports: [Icon],
  template: `<div class="crisis">
    <app-icon name="alert" />
    <p>
      <strong>Need urgent help?</strong> Room to Breathe is not an emergency service. Call
      Tele-MANAS on <a href="tel:14416">14416</a> (free, 24×7) or <a href="tel:112">112</a>, or go
      to your nearest hospital.
    </p>
  </div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CrisisBox {}

@Component({
  selector: 'app-service-cards',
  imports: [RouterLink, Icon, Reveal],
  template: ` <div class="row g-4">
      @for (s of services(); track s.slug) {
        <div class="col-md-6 col-lg-4">
          <article class="service-card" [class.featured]="s.featured" appReveal>
            @if (s.badge) {
              <span class="rtb-badge">{{ s.badge }}</span>
            }
            <h3>{{ s.name }}</h3>
            <p class="mb-0">{{ s.short }}</p>
            <div class="price-row">
              <span class="price">{{ fee(s.price) }}</span><span class="price-meta"
                >/ {{ s.duration }} session</span
              >
            </div>
            <p class="svc-modes">
              @for (m of s.modes; track m) {
                <span class="pill pill-sm"
                  ><app-icon [name]="m === 'online' ? 'video' : 'pin'" /> {{ modeLabels[m] }}</span
                >
              }
            </p>
            <ul class="checklist flex-grow-1">
              @for (p of s.points; track p) {
                <li>
                  <app-icon name="check" /><span>{{ p }}</span>
                </li>
              }
            </ul>
            <div class="d-grid gap-3">
              <a
                class="btn"
                [class.btn-accent]="s.featured"
                [class.btn-primary]="!s.featured"
                routerLink="/book-online"
                [queryParams]="{ service: s.slug }"
                fragment="book"
                >Book {{ s.name }} <app-icon name="arrow"
              /></a>
              <a class="link-arrow" [routerLink]="['/service-page', s.slug]"
                >Learn more<span class="visually-hidden"> about {{ s.name }}</span>
                <app-icon name="arrow"
              /></a>
            </div>
          </article>
        </div>
      }
    </div>
    @if (freeCall(); as c) {
      <div class="free-call-strip" appReveal>
        <div>
          <p class="fw-semibold mb-1">Not sure yet? Talk to us first.</p>
          <p class="mb-0 small">
            A free {{ c.duration }} video call to ask questions and see if we are the right fit. No
            obligation to book.
          </p>
        </div>
        <a
          class="btn btn-outline-primary"
          routerLink="/book-online"
          [queryParams]="{ service: c.slug }"
          fragment="book"
          >Book a free call <app-icon name="arrow"
        /></a>
      </div>
    }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ServiceCards {
  private readonly catalog = inject(Catalog);
  // paid sessions as cards; the free discovery call gets its own line underneath
  protected readonly services = computed(() => this.catalog.services().filter((s) => s.price > 0));
  protected readonly freeCall = computed(() => this.catalog.services().find((s) => s.price === 0));
  protected readonly modeLabels = MODE_LABELS;
  protected readonly inr = inr;
  protected readonly fee = fee;
}

@Component({
  selector: 'app-concern-tiles',
  imports: [RouterLink, Icon, Reveal],
  template: ` <div class="row g-4">
    @for (c of items(); track c.slug) {
      <div class="col-sm-6 col-lg-3">
        <article class="card h-100 card-link-hover position-relative" appReveal>
          <div class="card-body d-flex flex-column">
            <div class="icon-tile"><app-icon [name]="c.icon" /></div>
            <h3 class="h4">
              <a
                class="stretched-link text-reset text-decoration-none"
                [routerLink]="['/', c.slug]"
                >{{ c.name }}</a
              >
            </h3>
            <p class="flex-grow-1">{{ c.card }}</p>
            <span class="link-arrow" aria-hidden="true">Learn more <app-icon name="arrow" /></span>
          </div>
        </article>
      </div>
    }
  </div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConcernTiles {
  readonly items = input(CONCERNS);
}

@Component({
  selector: 'app-steps',
  imports: [Reveal],
  template: ` <ol class="row g-4 list-unstyled mb-0">
    @for (s of steps; track s.title; let i = $index) {
      <li class="col-md-4">
        <div class="step-card" appReveal>
          <span class="step-num">0{{ i + 1 }}</span>
          <h3>{{ s.title }}</h3>
          <p>{{ s.text }}</p>
        </div>
      </li>
    }
  </ol>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Steps {
  protected readonly steps = [
    {
      title: 'Reach out',
      text: SITE.freeIntroCall
        ? 'Send a message or book a free introductory call. We will talk about what brings you here and answer your questions.'
        : "Send us a message, take the short assessment or book directly. If you're unsure where to start, a 30-minute Quick Clarity Connect is a gentle first step.",
    },
    {
      title: 'First session',
      text: 'We meet online in a private, comfortable space to understand your story and shape goals together, at a pace that feels right.',
    },
    {
      title: 'Ongoing sessions',
      text: 'Regular sessions at a steady pace, with space to reflect, build skills and review your progress along the way.',
    },
  ];
}

// accordion without bootstrap js
@Component({
  selector: 'app-faq-list',
  template: ` <div class="accordion">
    @for (f of items(); track f.q; let i = $index) {
      <div class="accordion-item">
        <h3 class="accordion-header m-0">
          <button
            class="accordion-button"
            type="button"
            [class.collapsed]="open() !== i"
            (click)="open.set(open() === i ? -1 : i)"
            [attr.aria-expanded]="open() === i"
            [attr.aria-controls]="id + i"
          >
            {{ f.q }}
          </button>
        </h3>
        <div class="accordion-collapse collapse" [class.show]="open() === i" [id]="id + i">
          <div class="accordion-body">
            @for (p of f.a; track $index) {
              <p [class.mb-0]="$last">{{ p }}</p>
            }
          </div>
        </div>
      </div>
    }
  </div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FaqList {
  readonly items = input.required<Faq[]>();
  protected readonly open = signal(-1);
  protected readonly id = 'faq-' + Math.random().toString(36).slice(2, 7);
}
