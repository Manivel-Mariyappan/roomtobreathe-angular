import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DataStore } from '../../app/core/data-store';
import { fmtDate, fmtTime } from '../../app/core/availability';
import { BOOKING_STATUS, ENQUIRY_STATUS } from '../core/labels';
import { Lookups } from '../core/lookups';
import { Access } from '../core/access';
import { sameClient } from '../core/clients';
import { AdminCard } from './admin-card';
import { formatDateTime } from './grid';

type Item =
  | { kind: 'booking'; key: string; sort: string; id: string }
  | { kind: 'enquiry'; key: string; sort: string; id: string };

// Everything we know about a client from earlier visits and messages, newest first, so the
// notes left last time are in front of you when they come back.
@Component({
  selector: 'admin-client-history',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AdminCard],
  template: `
    @if (items().length) {
      <admin-card heading="Client history" [subtitle]="summary()" icon="↺">
        <ol class="list-unstyled mb-0 vstack gap-3 small client-history">
          @for (it of items(); track it.key) {
            @if (it.kind === 'booking') {
              @let b = booking(it.id)!;
              <li>
                <div class="d-flex flex-wrap align-items-center gap-2">
                  <strong>{{ fmtDate(b.date) }}, {{ fmtTime(b.time) }}</strong>
                  <span class="badge rounded-pill text-bg-{{ bookingStatus[b.status].color }}">
                    {{ bookingStatus[b.status].label }}
                  </span>
                </div>
                <div class="text-body-secondary">
                  {{ names.serviceName(b.service) }} · {{ names.therapistName(b.therapistId) }} ·
                  {{ names.modeName(b.mode) }} · {{ b.id }}
                </div>
                @if (access.seesSessionNotes() && (b.nextVisit?.notes || b.nextVisit?.date)) {
                  <div class="history-note next">
                    <span class="fw-semibold">For the next visit</span>
                    @if (b.nextVisit?.date) {
                      (around {{ fmtDate(b.nextVisit!.date) }})
                    }
                    @if (b.nextVisit?.notes) {
                      <div style="white-space: pre-line">{{ b.nextVisit!.notes }}</div>
                    }
                  </div>
                }
                @if (b.notes) {
                  <div class="history-note">
                    <span class="fw-semibold">Client wrote:</span>
                    {{ b.notes }}
                  </div>
                }
                @if (b.adminNotes) {
                  <div class="history-note">
                    <span class="fw-semibold">Private note:</span>
                    {{ b.adminNotes }}
                  </div>
                }
              </li>
            } @else {
              @let e = enquiry(it.id)!;
              <li>
                <div class="d-flex flex-wrap align-items-center gap-2">
                  <strong>Enquiry · {{ formatDateTime(e.createdAt) }}</strong>
                  <span class="badge rounded-pill text-bg-{{ enquiryStatus[e.status].color }}">
                    {{ enquiryStatus[e.status].label }}
                  </span>
                </div>
                <div class="text-body-secondary">{{ e.subject }}</div>
                <div class="history-note">{{ e.message }}</div>
                @for (c of e.comments ?? []; track c.at) {
                  <div class="history-note">
                    <span class="fw-semibold">{{ c.by }}</span>
                    <span class="text-body-secondary">· {{ formatDateTime(c.at) }}</span>
                    <div style="white-space: pre-line">{{ c.text }}</div>
                  </div>
                }
              </li>
            }
          }
        </ol>
      </admin-card>
    }
  `,
  styles: `
    .client-history li + li {
      border-top: 1px solid var(--bs-border-color);
      padding-top: 0.75rem;
    }
    .history-note {
      margin-top: 0.35rem;
      padding: 0.4rem 0.6rem;
      border-radius: 0.5rem;
      background: var(--bs-tertiary-bg);
    }
    .history-note.next {
      background: #fbefe6;
      border-left: 3px solid #b5603f;
    }
  `,
})
export class ClientHistory {
  private readonly store = inject(DataStore);
  readonly names = inject(Lookups);
  readonly access = inject(Access);
  readonly email = input('');
  readonly phone = input('');
  // the record already open, left out of its own history
  readonly excludeId = input('');

  readonly fmtDate = fmtDate;
  readonly fmtTime = fmtTime;
  readonly formatDateTime = formatDateTime;
  readonly bookingStatus = BOOKING_STATUS;
  readonly enquiryStatus = ENQUIRY_STATUS;

  private readonly who = computed(() => ({ email: this.email(), phone: this.phone() }));
  private readonly bookings = computed(() =>
    this.access.bookings().filter((b) => b.id !== this.excludeId() && sameClient(this.who(), b)),
  );
  private readonly enquiries = computed(() =>
    !this.access.seesEnquiries()
      ? []
      : this.store
          .enquiries()
          .filter((e) => e.id !== this.excludeId() && sameClient(this.who(), e)),
  );

  readonly items = computed<Item[]>(() =>
    [
      ...this.bookings().map((b) => ({
        kind: 'booking' as const,
        key: 'b' + b.id,
        sort: `${b.date}T${b.time}`,
        id: b.id,
      })),
      ...this.enquiries().map((e) => ({
        kind: 'enquiry' as const,
        key: 'e' + e.id,
        sort: e.createdAt,
        id: e.id,
      })),
    ].sort((a, b) => b.sort.localeCompare(a.sort)),
  );

  readonly summary = computed(() => {
    const done = this.bookings().filter((b) => b.status === 'completed').length;
    const n = this.enquiries().length;
    return `${done} completed session${done === 1 ? '' : 's'} · ${n} enquir${n === 1 ? 'y' : 'ies'}`;
  });

  booking(id: string) {
    return this.store.bookings().find((b) => b.id === id);
  }
  enquiry(id: string) {
    return this.store.enquiries().find((e) => e.id === id);
  }
}
