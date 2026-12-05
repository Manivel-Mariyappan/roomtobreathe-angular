import { Directive, ElementRef, PLATFORM_ID, afterNextRender, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

// fade-in on scroll; browser only so the prerendered html stays visible
@Directive({ selector: '[appReveal]' })
export class Reveal {
  constructor() {
    const el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    afterNextRender(() => {
      if (
        matchMedia('(prefers-reduced-motion: reduce)').matches ||
        !('IntersectionObserver' in window)
      )
        return;
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight) return; // already on screen: no animation, no flash
      el.classList.add('reveal');
      // cards side by side come in left to right instead of all at once
      const step = Math.min(3, Math.round((r.left / innerWidth) * 4));
      if (step > 0) el.style.setProperty('--reveal-delay', `${step * 0.09}s`);
      const io = new IntersectionObserver(
        ([e]) => {
          if (e.isIntersecting) {
            el.classList.add('in');
            io.disconnect();
          }
        },
        { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
      );
      io.observe(el);
    });
  }
}
