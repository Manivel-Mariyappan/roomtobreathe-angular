import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MODE_LABELS } from '../data/content';
import { SessionMode, Therapist } from '../data/models';
import { Icon } from './icon';

// One therapist as clients see them: photo, training, registration and how they work.
// Empty fields are simply left out, so a profile still looks right while it's being filled in.
@Component({
  selector: 'app-therapist-card',
  imports: [Icon],
  template: `
    @let t = therapist();
    <article class="card h-100 therapist-card">
      <div class="card-body">
        <div class="d-flex align-items-center gap-3 mb-3">
          @if (t.photo) {
            <img
              class="therapist-photo"
              [src]="t.photo"
              [alt]="'Photo of ' + t.name"
              loading="lazy"
            />
          } @else {
            <span class="avatar-initial" aria-hidden="true">{{ t.name.charAt(0) }}</span>
          }
          <div>
            <h3 class="h5 mb-0">{{ t.name }}</h3>
            <p class="small text-muted-rtb mb-0">{{ t.role }}</p>
          </div>
        </div>
        @if (t.credentials || t.rciNumber) {
          <ul class="therapist-facts">
            @if (t.credentials) {
              <li><app-icon name="book" />{{ t.credentials }}</li>
            }
            @if (t.rciNumber) {
              <li>
                <app-icon name="shield" />Registered with the Rehabilitation Council of India,
                {{ t.rciNumber }}
              </li>
            }
          </ul>
        }
        @for (p of fullBio() ? t.bio : t.bio.slice(0, 1); track $index) {
          <p class="small">{{ p }}</p>
        }
        @if (t.focus.length) {
          <div class="d-flex flex-wrap gap-2 mb-3">
            @for (f of t.focus; track f) {
              <span class="pill pill-sm">{{ f }}</span>
            }
          </div>
        }
        <ul class="therapist-facts mb-0">
          <li><app-icon name="video" />{{ formats() }}</li>
          @if (t.languages.length) {
            <li><app-icon name="message" />Sessions in {{ languages() }}</li>
          }
        </ul>
      </div>
    </article>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TherapistCard {
  readonly therapist = input.required<Therapist>();
  readonly fullBio = input(false);
  // on a service page, only the formats that service offers
  readonly modes = input<SessionMode[] | null>(null);

  protected readonly formats = computed(() => {
    const only = this.modes();
    return this.therapist()
      .modes.filter((m) => !only || only.includes(m))
      .map((m) => MODE_LABELS[m])
      .join(' or ');
  });
  // "English, Tamil and Hindi"
  protected readonly languages = computed(() => {
    const list = this.therapist().languages;
    return list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0];
  });
}
