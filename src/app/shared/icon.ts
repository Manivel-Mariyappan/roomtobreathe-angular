import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { ICONS } from './icons';

/** <app-icon name="arrow" /> — inline SVG icon from our own trusted set. */
@Component({
  selector: 'app-icon',
  template: '',
  host: { class: 'rtb-icon', 'aria-hidden': 'true', '[innerHTML]': 'svg()', '[style.display]': '"inline-flex"' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Icon {
  readonly name = input.required<string>();
  private readonly sanitizer = inject(DomSanitizer);
  protected readonly svg = computed(() =>
    this.sanitizer.bypassSecurityTrustHtml(
      `<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" focusable="false">${ICONS[this.name()] ?? ''}</svg>`,
    ),
  );
}
