import { Injectable, afterNextRender, computed, inject } from '@angular/core';
import { IN_PERSON, SERVICES, THERAPISTS } from '../data/content';
import { SessionMode } from '../data/models';
import { DataStore } from './data-store';

// Services, therapists and the in-person details for the public pages.
// Prerendered HTML uses the built-in lists from content.ts; once the page is running in the
// browser it switches to whatever the admin has saved.
@Injectable({ providedIn: 'root' })
export class Catalog {
  private readonly store = inject(DataStore);

  readonly allServices = computed(() => (this.store.ready() ? this.store.services() : SERVICES));
  readonly services = computed(() =>
    this.allServices()
      .filter((s) => s.active)
      .sort((a, b) => a.order - b.order),
  );
  readonly therapists = computed(() =>
    (this.store.ready() ? this.store.therapists() : THERAPISTS)
      .filter((t) => t.active)
      .sort((a, b) => a.order - b.order),
  );
  readonly inPerson = computed(() => this.store.settings()?.inPerson ?? IN_PERSON);
  readonly offersInPerson = computed(() =>
    this.services().some((s) => s.modes.includes('in_person')),
  );

  constructor() {
    // after hydration, so the prerendered markup is reused as is
    afterNextRender(() => this.store.load().catch(() => undefined));
  }

  service(slug: string) {
    return this.allServices().find((s) => s.slug === slug);
  }

  // people who take this service, optionally in one format
  therapistsFor(slug: string, mode?: SessionMode) {
    return this.therapists().filter(
      (t) => t.services.includes(slug) && (!mode || t.modes.includes(mode)),
    );
  }
}
