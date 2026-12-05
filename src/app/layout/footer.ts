import { ChangeDetectionStrategy, Component, HostListener, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE } from '../data/content';
import { Analytics } from '../core/analytics';
import { Catalog } from '../core/catalog';
import { Icon } from '../shared/icon';

@Component({
  selector: 'app-footer',
  imports: [RouterLink, Icon],
  templateUrl: './footer.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Footer {
  protected readonly site = SITE;
  protected readonly catalog = inject(Catalog);
  protected readonly analytics = inject(Analytics);
  protected readonly services = this.catalog.services;
  protected readonly year = new Date().getFullYear();
  protected readonly socials = Object.entries(SITE.social).filter(([, url]) => !!url);
  protected readonly phoneHref = 'tel:' + SITE.phone.replace(/\s/g, '');
  protected readonly waHref =
    `https://wa.me/${SITE.whatsapp}?text=` +
    encodeURIComponent("Hello Room to Breathe, I'd like to know more about booking a session.");
  protected readonly showFloat = signal(false);
  @HostListener('window:scroll')
  onScroll() {
    this.showFloat.set(window.scrollY > 700);
  }
}
