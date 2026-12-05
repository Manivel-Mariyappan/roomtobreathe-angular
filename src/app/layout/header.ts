import { ChangeDetectionStrategy, Component, HostListener, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { CONCERNS } from '../data/content';
import { Catalog } from '../core/catalog';
import { Icon } from '../shared/icon';
import { fee, inr } from '../shared/util';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive, Icon],
  templateUrl: './header.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Header {
  protected readonly services = inject(Catalog).services;
  protected readonly concerns = CONCERNS;
  protected readonly inr = inr;
  protected readonly fee = fee;
  protected readonly menuOpen = signal(false);
  protected readonly openDropdown = signal<'services' | 'concerns' | 'resources' | null>(null);
  protected readonly scrolled = signal(false);
  private closeTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(Router)
      .events.pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe(() => {
        this.menuOpen.set(false);
        this.openDropdown.set(null);
      });
  }

  @HostListener('window:scroll')
  onScroll() {
    this.scrolled.set(window.scrollY > 8);
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    this.openDropdown.set(null);
    this.menuOpen.set(false);
  }

  protected toggle(name: 'services' | 'concerns' | 'resources') {
    this.openDropdown.update((cur) => (cur === name ? null : name));
  }
  protected hoverOpen(name: 'services' | 'concerns' | 'resources') {
    if (window.matchMedia('(hover: hover) and (min-width: 1200px)').matches) {
      clearTimeout(this.closeTimer);
      this.openDropdown.set(name);
    }
  }
  protected hoverClose() {
    if (window.matchMedia('(hover: hover) and (min-width: 1200px)').matches)
      this.closeTimer = setTimeout(() => this.openDropdown.set(null), 160);
  }
}
