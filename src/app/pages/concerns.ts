import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONCERNS } from '../data/content';
import { SeoService } from '../core/seo.service';
import { ConcernTiles, CtaBand, PageHero } from '../shared/sections';

@Component({
  selector: 'app-concerns',
  imports: [RouterLink, ConcernTiles, CtaBand, PageHero],
  template: ` <app-page-hero
      [crumbs]="[['Concerns', 'concerns']]"
      eyebrow="Concerns we support"
      heading="What brings you here?"
      lead="Whatever you're carrying, it deserves to be understood. Explore the areas we work with, or search for what you're experiencing."
    >
      <div class="mt-4" style="max-width:520px">
        <label class="visually-hidden" for="concern-filter">Search concerns</label>
        <input
          class="form-control form-control-lg"
          id="concern-filter"
          type="search"
          placeholder="Try “sleep”, “work”, “teenager”, “grief”…"
          autocomplete="off"
          [value]="query()"
          (input)="query.set($any($event.target).value)"
        />
      </div>
    </app-page-hero>
    <section class="section">
      <div class="container">
        <h2 class="visually-hidden">All concerns</h2>
        <app-concern-tiles [items]="results()" />
        @if (!results().length) {
          <div class="card card-soft text-center mt-2">
            <div class="card-body">
              <h3>Not sure where it fits?</h3>
              <p>
                Many experiences don't fit neatly into one category. Take the assessment or write to
                us, and we'll help you find the right starting point.
              </p>
              <div class="d-flex flex-wrap justify-content-center gap-2">
                <a class="btn btn-primary" routerLink="/take-an-assessment">Take the assessment</a
                ><a class="btn btn-outline-primary" routerLink="/contact-us">Contact us</a>
              </div>
            </div>
          </div>
        }
      </div>
    </section>
    <app-cta-band />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConcernsPage {
  protected readonly query = signal('');
  protected readonly results = computed(() => {
    const q = this.query().trim().toLowerCase();
    return q
      ? CONCERNS.filter((c) => (c.name + ' ' + c.keywords + ' ' + c.card).toLowerCase().includes(q))
      : CONCERNS;
  });
  constructor() {
    inject(SeoService).set({
      path: 'concerns/',
      title: 'Concerns We Support',
      crumbs: [['Concerns', 'concerns/']],
      description:
        "Explore the concerns Room to Breathe supports: anxiety, depression, relationships, child & adolescent development, women's mental health, trauma, workplace stress and self-esteem.",
    });
  }
}
