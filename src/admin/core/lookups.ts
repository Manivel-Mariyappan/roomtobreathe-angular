import { Injectable, computed, inject } from '@angular/core';
import { DataStore } from '../../app/core/data-store';
import { MODE_LABELS } from '../../app/data/content';
import { SessionMode } from '../../app/data/models';

// Names for the slugs and ids stored on bookings. Services and therapists are edited in the
// admin, so these always read the store rather than the built-in lists.
@Injectable({ providedIn: 'root' })
export class Lookups {
  private readonly store = inject(DataStore);
  private readonly services = computed(
    () => new Map(this.store.services().map((s) => [s.slug, s.name])),
  );
  private readonly therapists = computed(
    () => new Map(this.store.therapists().map((t) => [t.id, t.name])),
  );

  serviceName = (slug: string) => this.services().get(slug) ?? slug;
  therapistName = (id: string) => this.therapists().get(id) ?? (id ? 'Removed therapist' : '-');
  modeName = (mode: SessionMode) => MODE_LABELS[mode] ?? mode;
}
