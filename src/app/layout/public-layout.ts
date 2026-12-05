import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CookieBanner } from './cookie-banner';
import { Footer } from './footer';
import { Header } from './header';

@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, Header, Footer, CookieBanner],
  template: `<app-header />
    <main id="main"><router-outlet /></main>
    <app-footer />
    <app-cookie-banner />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicLayout {}
