import { ChangeDetectionStrategy, Component, HostListener, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SERVICES, SITE } from '../data/content';
import { Icon } from '../shared/icon';

@Component({
  selector: 'app-footer',
  imports: [RouterLink, Icon],
  templateUrl: './footer.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Footer {
  protected readonly site = SITE;
  protected readonly services = SERVICES;
  protected readonly year = new Date().getFullYear();
  protected readonly socials = Object.entries(SITE.social).filter(([, url]) => !!url);
  protected readonly phoneHref = 'tel:' + SITE.phone.replace(/\s/g, '');
  protected readonly showFloat = signal(false);
  @HostListener('window:scroll')
  onScroll() {
    this.showFloat.set(window.scrollY > 700);
  }
}
