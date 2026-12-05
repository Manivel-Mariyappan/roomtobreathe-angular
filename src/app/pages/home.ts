import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FAQS, SITE } from '../data/content';
import { SeoService } from '../core/seo.service';
import { Art } from '../shared/art';
import { Breathing } from '../shared/breathing';
import { Icon } from '../shared/icon';
import { Reveal } from '../shared/reveal';
import { ConcernTiles, CrisisBox, CtaBand, FaqList, ServiceCards, Steps } from '../shared/sections';
import { inr } from '../shared/util';

@Component({
  selector: 'app-home',
  imports: [
    RouterLink,
    Art,
    Breathing,
    Icon,
    Reveal,
    ConcernTiles,
    CrisisBox,
    CtaBand,
    FaqList,
    ServiceCards,
    Steps,
  ],
  templateUrl: './home.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home {
  protected readonly site = SITE;
  protected readonly faqs = FAQS.slice(0, 5);
  protected readonly inr = inr;
  constructor() {
    inject(SeoService).set({
      home: true,
      path: '',
      title: 'Online Therapy in Chennai | Room to Breathe',
      description:
        'Confidential online therapy from Chennai for anxiety, depression, relationships, children & teens, work stress and grief. Book individual or couple sessions from ₹1,500.',
    });
  }
}
