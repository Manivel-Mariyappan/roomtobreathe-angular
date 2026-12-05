import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONCERNS, SITE } from '../data/content';
import { SeoService } from '../core/seo.service';
import { Art } from '../shared/art';
import { Icon } from '../shared/icon';
import { Reveal } from '../shared/reveal';
import { ConcernTiles, CrisisBox, CtaBand, PageHero } from '../shared/sections';
import { concernBySlug, serviceBySlug } from '../shared/util';

@Component({
  selector: 'app-concern',
  imports: [RouterLink, Art, Icon, Reveal, ConcernTiles, CrisisBox, CtaBand, PageHero],
  templateUrl: './concern.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConcernPage {
  // from the route data
  readonly slug = input.required<string>();
  protected readonly c = computed(() => concernBySlug(this.slug()));
  protected readonly index = computed(() => CONCERNS.indexOf(this.c()));
  protected readonly rec = computed(() => serviceBySlug(this.c().service));
  protected readonly related = computed(() =>
    CONCERNS.filter((x) => x.slug !== this.slug()).slice(0, 4),
  );
  private readonly seo = inject(SeoService);

  constructor() {
    effect(() => {
      const c = this.c();
      this.seo.set({
        path: `${c.slug}/`,
        title: `${c.name}: Online Therapy in Chennai`,
        description: `${c.lead} Confidential online therapy for ${c.name.toLowerCase()} with Room to Breathe, Chennai.`,
        crumbs: [
          ['Concerns', 'concerns/'],
          [c.name, `${c.slug}/`],
        ],
        schema: [
          {
            '@context': 'https://schema.org',
            '@type': 'MedicalWebPage',
            name: c.name,
            url: `${SITE.url}/${c.slug}/`,
            about: { '@type': 'MedicalCondition', name: c.name },
          },
        ],
      });
    });
  }
}
