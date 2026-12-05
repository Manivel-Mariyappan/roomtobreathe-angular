import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Footer } from './footer';
import { Header } from './header';

@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, Header, Footer],
  template: `<app-header />
    <main id="main"><router-outlet /></main>
    <app-footer />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicLayout {}
