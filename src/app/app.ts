import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

const isPortal = (url: string) => /^\/admin(\/|$|\?)/.test(url);

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `<router-outlet />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  constructor() {
    const doc = inject(DOCUMENT);
    inject(Router)
      .events.pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((e) => {
        // drop the admin stylesheet again when leaving /admin (see admin/core/admin-styles.ts)
        if (!isPortal(e.urlAfterRedirects)) {
          doc.documentElement.classList.remove('rtb-portal');
          doc.getElementById('rtb-portal-css')?.remove();
        }
      });
  }
}
