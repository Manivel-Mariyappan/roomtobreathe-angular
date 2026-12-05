import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

const PALETTES = [
  ['#d7e3d8', '#ede5d5', '#c27455', '#4f8b74', '#0b4f3d', '#1f6450'],
  ['#f6e4da', '#f6f1e7', '#e0a184', '#b9cdbf', '#4f8b74', '#0b4f3d'],
  ['#e9f0e8', '#d7e3d8', '#c27455', '#1f6450', '#0a3a2d', '#4f8b74'],
];

/** Abstract landscape illustration (pure SVG, no image request). */
@Component({
  selector: 'app-art',
  template: `
    <div class="art" [class.wide]="wide()">
      <span [innerHTML]="svg()"></span>
      @if (captionTitle()) {
        <div class="art-caption"><strong>{{ captionTitle() }}</strong>{{ captionText() }}</div>
      }
    </div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Art {
  readonly variant = input(0);
  readonly wide = input(false);
  readonly captionTitle = input('');
  readonly captionText = input('');
  private readonly sanitizer = inject(DomSanitizer);
  protected readonly svg = computed(() => {
    const v = this.variant() % 3;
    const [a, b, sun, h1, h2, leaf] = PALETTES[v];
    const id = `rtb-g${v}`;
    const cx = 270 - v * 60, cy = 150 + v * 20;
    return this.sanitizer.bypassSecurityTrustHtml(`<svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<rect width="400" height="500" fill="url(#${id})"/><circle cx="${cx}" cy="${cy}" r="70" fill="${sun}" opacity=".9"/>
<circle cx="${cx}" cy="${cy}" r="105" fill="none" stroke="${sun}" stroke-opacity=".25"/>
<path d="M0 330 C80 280 150 300 220 330 S340 360 400 310 V500 H0Z" fill="${h1}" opacity=".55"/>
<path d="M0 380 C90 340 170 370 240 395 S350 400 400 370 V500 H0Z" fill="${h2}" opacity=".9"/>
<path d="M0 440 C100 410 200 450 280 445 S370 430 400 420 V500 H0Z" fill="${leaf}"/>
<path d="M70 330 C70 290 50 260 30 250 C35 280 50 305 70 330Z" fill="${h1}" opacity=".8"/>
<path d="M70 330 C72 300 90 275 115 268 C108 295 92 315 70 330Z" fill="${h2}" opacity=".7"/>
<g fill="none" stroke="${h2}" stroke-width="2" stroke-linecap="round" opacity=".75"><path d="M60 120 c12 -8 24 -8 36 0 s24 8 36 0"/><path d="M80 140 c9 -6 18 -6 27 0 s18 6 27 0"/></g></svg>`);
  });
}
