import { ChangeDetectionStrategy, Component, OnDestroy, input, signal } from '@angular/core';

type Phase = [label: string, seconds: number, scale: number];
const PATTERNS: Record<string, { label: string; seq: Phase[] }> = {
  calm: {
    label: 'Calm · 4–6',
    seq: [
      ['Breathe in', 4, 1],
      ['Breathe out', 6, 0.7],
    ],
  },
  box: {
    label: 'Box · 4–4–4–4',
    seq: [
      ['Breathe in', 4, 1],
      ['Hold', 4, 1],
      ['Breathe out', 4, 0.7],
      ['Hold', 4, 0.7],
    ],
  },
  sleep: {
    label: 'Sleep · 4–7–8',
    seq: [
      ['Breathe in', 4, 1],
      ['Hold', 7, 1],
      ['Breathe out', 8, 0.7],
    ],
  },
};

@Component({
  selector: 'app-breathing',
  template: ` <div class="breath">
    <div>
      <h3>{{ heading() }}</h3>
      <p class="mt-2 mb-0">Follow the circle. Breathe in as it grows, out as it softens.</p>
    </div>
    <div
      class="breath-patterns d-flex flex-wrap justify-content-center gap-2"
      role="group"
      aria-label="Breathing pattern"
    >
      @for (p of patternKeys; track p) {
        <button
          type="button"
          class="btn"
          [class.btn-light]="pattern() === p"
          [class.btn-outline-light]="pattern() !== p"
          [attr.aria-pressed]="pattern() === p"
          (click)="choose(p)"
        >
          {{ patterns[p].label }}
        </button>
      }
    </div>
    <div class="breath-stage">
      <div
        class="breath-circle"
        [style.transform]="'scale(' + scale() + ')'"
        [style.transition-duration]="duration() + 's'"
      ></div>
      <span class="breath-text" aria-live="polite">{{ text() }}</span>
    </div>
    <p class="breath-timer" aria-hidden="true">{{ timer() }}</p>
    <button class="btn btn-light" type="button" (click)="running() ? stop() : start()">
      {{ running() ? 'Stop' : 'Begin' }}
    </button>
  </div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Breathing implements OnDestroy {
  readonly heading = input('Take a moment to breathe');
  protected readonly patterns = PATTERNS;
  protected readonly patternKeys = Object.keys(PATTERNS);
  protected readonly pattern = signal('calm');
  protected readonly running = signal(false);
  protected readonly text = signal('Ready');
  protected readonly timer = signal('');
  protected readonly scale = signal(0.7);
  protected readonly duration = signal(1.2);
  private phaseTimer?: ReturnType<typeof setTimeout>;
  private tick?: ReturnType<typeof setInterval>;
  private cycles = 0;

  protected choose(p: string) {
    this.pattern.set(p);
    if (this.running()) {
      this.stop(false);
      this.start();
    }
  }

  protected start() {
    this.cycles = 0;
    this.running.set(true);
    let k = 0;
    const seq = PATTERNS[this.pattern()].seq;
    const phase = () => {
      if (!this.running()) return;
      const [label, secs, scale] = seq[k];
      this.text.set(label);
      this.duration.set(secs);
      this.scale.set(scale);
      let left = secs;
      this.timer.set(String(left));
      clearInterval(this.tick);
      this.tick = setInterval(() => {
        left--;
        if (left > 0) this.timer.set(String(left));
      }, 1000);
      k = (k + 1) % seq.length;
      if (k === 0) this.cycles++;
      this.phaseTimer = setTimeout(phase, secs * 1000);
    };
    phase();
  }

  protected stop(report = true) {
    this.running.set(false);
    clearTimeout(this.phaseTimer);
    clearInterval(this.tick);
    this.duration.set(1.2);
    this.scale.set(0.7);
    this.text.set('Ready');
    this.timer.set(
      report && this.cycles
        ? `${this.cycles} breath${this.cycles > 1 ? 's' : ''} completed. Well done.`
        : '',
    );
  }

  ngOnDestroy() {
    clearTimeout(this.phaseTimer);
    clearInterval(this.tick);
  }
}
