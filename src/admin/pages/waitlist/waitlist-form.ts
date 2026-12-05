import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgbActiveOffcanvas, NgbOffcanvas } from '@ng-bootstrap/ng-bootstrap';
import { NgSelectComponent } from '@ng-select/ng-select';
import { DataStore } from '../../../app/core/data-store';
import { eligible, fmtDate, fmtTime } from '../../../app/core/availability';
import { OpenSlot, WAIT_TIMES, WEEKDAYS, waitMatches } from '../../../app/core/growth';
import {
  AdminNote,
  BookingRecord,
  SessionMode,
  WaitStatus,
  WaitTime,
  WaitlistEntry,
} from '../../../app/data/models';
import { AdminAuthService } from '../../core/admin-auth.service';
import { AdminAlerts } from '../../core/alerts.service';
import { MODES, tenDigits } from '../../core/labels';
import { NumbersOnlyDirective } from '../../core/numbers-only.directive';
import { AdminCard } from '../../shared/admin-card';
import { formatDateTime } from '../../shared/grid';
import { BookingForm } from '../bookings/booking-form';

export const WAIT_STATUS: Record<WaitStatus, { label: string; color: string }> = {
  waiting: { label: 'Waiting', color: 'primary' },
  offered: { label: 'Time offered', color: 'warning' },
  booked: { label: 'Booked', color: 'success' },
  closed: { label: 'Closed', color: 'secondary' },
};

@Component({
  selector: 'app-waitlist-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, NgSelectComponent, NumbersOnlyDirective, AdminCard],
  host: { class: 'd-flex flex-column h-100' },
  template: `
    <div class="offcanvas-header border-bottom bg-white">
      <h2 class="offcanvas-title h5 mb-0" id="waitlist-form-title">
        {{ entry ? entry.name + ' · waitlist' : 'Add to waitlist' }}
      </h2>
      <button
        type="button"
        class="btn-close"
        aria-label="Close"
        (click)="offcanvas.dismiss()"
      ></button>
    </div>
    <form
      class="offcanvas-body bg-body-tertiary"
      [formGroup]="form"
      (ngSubmit)="save()"
      id="waitlist-form"
      novalidate
    >
      <div class="row g-3">
        <div class="col-lg-7">
          <admin-card heading="What they're waiting for" icon="⧗" [required]="true">
            <div class="row g-3">
              <div class="col-md-6">
                <label class="form-label" for="w-service"
                  >Service <span class="text-danger">*</span></label
                >
                <ng-select
                  labelForId="w-service"
                  formControlName="service"
                  [items]="services()"
                  bindLabel="name"
                  bindValue="slug"
                  [clearable]="false"
                />
              </div>
              <div class="col-md-6">
                <label class="form-label" for="w-mode">Format</label>
                <ng-select
                  labelForId="w-mode"
                  formControlName="mode"
                  [items]="modes"
                  bindLabel="label"
                  bindValue="id"
                  [clearable]="false"
                  [searchable]="false"
                />
              </div>
              <div class="col-12">
                <label class="form-label" for="w-therapist">Therapist</label>
                <ng-select
                  labelForId="w-therapist"
                  formControlName="therapistId"
                  [items]="therapists()"
                  bindLabel="name"
                  bindValue="id"
                  placeholder="Anyone"
                />
              </div>
              <div class="col-12">
                <span class="form-label d-block">Days</span>
                <div class="d-flex flex-wrap gap-2" role="group" aria-label="Days">
                  @for (d of weekdays; track d.id) {
                    <input
                      type="checkbox"
                      class="btn-check"
                      [id]="'w-day-' + d.id"
                      autocomplete="off"
                      [checked]="value().days?.includes(d.id)"
                      (change)="toggle('days', d.id, $any($event.target).checked)"
                    />
                    <label class="btn btn-sm btn-outline-secondary" [for]="'w-day-' + d.id">{{
                      d.label
                    }}</label>
                  }
                </div>
                <div class="form-text">None ticked means any day.</div>
              </div>
              <div class="col-12">
                <span class="form-label d-block">Times</span>
                <div class="d-flex flex-wrap gap-2" role="group" aria-label="Times">
                  @for (t of waitTimes; track t.id) {
                    <input
                      type="checkbox"
                      class="btn-check"
                      [id]="'w-time-' + t.id"
                      autocomplete="off"
                      [checked]="value().times?.includes(t.id)"
                      (change)="toggle('times', t.id, $any($event.target).checked)"
                    />
                    <label class="btn btn-sm btn-outline-secondary" [for]="'w-time-' + t.id">{{
                      t.label
                    }}</label>
                  }
                </div>
              </div>
              <div class="col-12">
                <label class="form-label" for="w-notes">Notes</label>
                <input id="w-notes" class="form-control" formControlName="notes" />
              </div>
            </div>
          </admin-card>
          <admin-card heading="Client" icon="☺" [required]="true">
            <div class="row g-3">
              <div class="col-12">
                <label class="form-label" for="w-name"
                  >Name <span class="text-danger">*</span></label
                >
                <input
                  id="w-name"
                  class="form-control"
                  formControlName="name"
                  [class.is-invalid]="invalid('name')"
                />
                <div class="invalid-feedback">Name is required.</div>
              </div>
              <div class="col-md-6">
                <label class="form-label" for="w-mobile"
                  >Mobile / WhatsApp <span class="text-danger">*</span></label
                >
                <div class="input-group has-validation">
                  <span class="input-group-text">+91</span>
                  <input
                    id="w-mobile"
                    class="form-control"
                    formControlName="mobile"
                    maxlength="10"
                    appNumbersOnly
                    [decimals]="0"
                    [class.is-invalid]="invalid('mobile')"
                  />
                  <div class="invalid-feedback">Enter a 10-digit mobile number.</div>
                </div>
              </div>
              <div class="col-md-6">
                <label class="form-label" for="w-email">Email</label>
                <input
                  id="w-email"
                  type="email"
                  class="form-control"
                  formControlName="email"
                  [class.is-invalid]="invalid('email')"
                />
                <div class="invalid-feedback">Enter a valid email.</div>
              </div>
            </div>
          </admin-card>
        </div>
        <div class="col-lg-5">
          <admin-card
            heading="Open times that suit"
            [subtitle]="matches().length ? 'Soonest first' : ''"
            icon="▦"
          >
            @if (matches().length) {
              <ul class="list-unstyled vstack gap-2 mb-0">
                @for (m of matches(); track m.date + m.time) {
                  <li class="d-flex flex-wrap align-items-center gap-2">
                    <span class="me-auto small fw-semibold">{{ slotLabel(m) }}</span>
                    @if (entry) {
                      <a
                        class="btn btn-sm btn-outline-success"
                        [href]="offerLink(m)"
                        target="_blank"
                        rel="noopener"
                        (click)="offered(m)"
                        >Offer</a
                      >
                      <button
                        type="button"
                        class="btn btn-sm btn-outline-primary"
                        (click)="book(m)"
                      >
                        Book
                      </button>
                    }
                  </li>
                }
              </ul>
            } @else {
              <p class="small text-body-secondary mb-0">
                Nothing open that matches yet. Times show up here as soon as one frees up, for
                example after a cancellation or when hours are added.
              </p>
            }
          </admin-card>
          @if (entry) {
            <admin-card heading="Status" icon="⚑">
              <ng-select
                formControlName="status"
                ariaLabel="Status"
                [items]="statuses"
                bindLabel="label"
                bindValue="id"
                [searchable]="false"
                [clearable]="false"
              />
              <div card-footer>
                Added {{ formatDateTime(entry.createdAt) }} via
                {{ entry.source === 'website' ? 'the website' : 'admin' }}
              </div>
            </admin-card>
            <admin-card heading="Comments" icon="✎">
              @for (c of comments(); track c.at) {
                <div class="border rounded p-2 mb-2 small bg-white">
                  <div class="text-body-secondary">{{ c.by }} · {{ formatDateTime(c.at) }}</div>
                  {{ c.text }}
                </div>
              }
              <textarea
                class="form-control"
                rows="2"
                formControlName="comment"
                aria-label="Add a comment"
                placeholder="e.g. Offered Tue 6 pm, waiting to hear back"
              ></textarea>
              <div class="form-text">Saved with the entry.</div>
            </admin-card>
          }
        </div>
      </div>
    </form>
    <div class="border-top bg-white p-3 d-flex gap-2">
      @if (entry) {
        <button type="button" class="btn btn-outline-danger" (click)="remove()">Delete</button>
      }
      <button type="button" class="btn btn-outline-secondary ms-auto" (click)="offcanvas.dismiss()">
        Cancel
      </button>
      <button type="submit" form="waitlist-form" class="btn btn-primary px-4">
        {{ entry ? 'Save' : 'Add to waitlist' }}
      </button>
    </div>
  `,
})
export class WaitlistForm implements OnInit {
  private readonly store = inject(DataStore);
  private readonly alerts = inject(AdminAlerts);
  private readonly auth = inject(AdminAuthService);
  private readonly panels = inject(NgbOffcanvas);
  private readonly fb = inject(FormBuilder).nonNullable;
  readonly offcanvas = inject(NgbActiveOffcanvas);

  entry: WaitlistEntry | null = null;

  readonly formatDateTime = formatDateTime;
  readonly modes = MODES;
  readonly weekdays = WEEKDAYS;
  readonly waitTimes = WAIT_TIMES;
  readonly statuses = Object.entries(WAIT_STATUS).map(([id, s]) => ({ id, label: s.label }));
  readonly submitted = signal(false);
  readonly comments = signal<AdminNote[]>([]);

  readonly form = this.fb.group({
    service: ['', Validators.required],
    mode: this.fb.control<SessionMode>('online'),
    therapistId: this.fb.control<string | null>(null),
    days: this.fb.control<string[]>([]),
    times: this.fb.control<WaitTime[]>([]),
    notes: [''],
    name: ['', [Validators.required, Validators.maxLength(80)]],
    mobile: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]],
    email: ['', Validators.email],
    status: this.fb.control<WaitStatus>('waiting'),
    comment: [''],
  });
  readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  readonly services = computed(() => this.store.services().filter((s) => s.active));
  readonly therapists = computed(() => {
    const v = this.value();
    return eligible(this.store.therapists(), v.service ?? '', v.mode ?? 'online');
  });

  readonly matches = computed<OpenSlot[]>(() => {
    const v = this.value();
    const s = this.store.settings();
    const svc = this.store.services().find((x) => x.slug === v.service);
    if (!s || !svc) return [];
    return waitMatches(
      {
        service: svc.slug,
        mode: v.mode ?? 'online',
        therapistId: v.therapistId ?? '',
        days: v.days ?? [],
        times: v.times ?? [],
      },
      s,
      this.store.therapists(),
      this.store.bookings(),
      svc.minutes,
    );
  });

  ngOnInit(): void {
    const e = this.entry;
    this.comments.set(e?.comments ?? []);
    if (e) {
      this.form.patchValue({
        ...e,
        therapistId: e.therapistId || null,
        mobile: tenDigits(e.phone),
      });
    } else {
      this.form.patchValue({ service: this.services()[0]?.slug ?? '' });
    }
  }

  toggle(control: 'days' | 'times', id: string, on: boolean) {
    const c = this.form.controls[control] as unknown as {
      value: string[];
      setValue(v: string[]): void;
    };
    c.setValue(on ? [...c.value, id] : c.value.filter((x) => x !== id));
  }

  slotLabel(m: OpenSlot): string {
    return `${fmtDate(m.date, { weekday: 'short', day: 'numeric', month: 'short' })}, ${fmtTime(m.time)}`;
  }

  offerLink(m: OpenSlot): string {
    const e = this.entry!;
    const svc = this.store.services().find((s) => s.slug === e.service)?.name ?? 'session';
    const text = `Hello ${e.name.split(' ')[0]}, this is Room to Breathe. A ${svc} time has opened up: ${this.slotLabel(m)} IST. Would you like it? Reply here and we'll book it for you.`;
    return `https://wa.me/91${tenDigits(e.phone)}?text=${encodeURIComponent(text)}`;
  }

  // the WhatsApp message opens in a new tab; note what was offered
  async offered(m: OpenSlot) {
    const e = this.entry!;
    await this.store.updateWaitlist(e.id, {
      status: 'offered',
      comments: [...this.comments(), this.note(`Offered ${this.slotLabel(m)} on WhatsApp.`)],
    });
    this.comments.set(this.store.waitlist().find((x) => x.id === e.id)?.comments ?? []);
    this.form.controls.status.setValue('offered');
  }

  book(m: OpenSlot) {
    const e = this.entry!;
    const v = this.form.getRawValue();
    const ref = this.panels.open(BookingForm, {
      position: 'end',
      panelClass: 'rtb-offcanvas-xl',
      backdrop: 'static',
      ariaLabelledBy: 'booking-form-title',
    });
    (ref.componentInstance as BookingForm).prefill = {
      service: v.service,
      mode: v.mode,
      therapistId: v.therapistId || undefined,
      name: v.name,
      email: v.email,
      phone: e.phone,
      date: m.date,
      time: m.time,
    };
    void ref.result
      .then(async (rec: BookingRecord | undefined) => {
        if (!rec) return;
        await this.store.updateWaitlist(e.id, {
          status: 'booked',
          bookingId: rec.id,
          comments: [...this.comments(), this.note(`Booked ${rec.id} for ${this.slotLabel(m)}.`)],
        });
        this.offcanvas.close();
      })
      .catch(() => undefined);
  }

  private note(text: string) {
    return { at: new Date().toISOString(), by: this.auth.currentUser()?.fullName || 'Admin', text };
  }

  invalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || this.submitted());
  }

  async save(): Promise<void> {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      void this.alerts.error(
        'Please check the form',
        'Service, name and a 10-digit mobile number are required.',
      );
      return;
    }
    const v = this.form.getRawValue();
    const fields = {
      service: v.service,
      mode: v.mode,
      therapistId: v.therapistId ?? '',
      days: v.days,
      times: v.times,
      notes: v.notes.trim(),
      name: v.name.trim(),
      email: v.email.trim(),
      phone: `+91 ${v.mobile.slice(0, 5)} ${v.mobile.slice(5)}`,
    };
    const comment = v.comment.trim();
    if (this.entry) {
      await this.store.updateWaitlist(this.entry.id, {
        ...fields,
        status: v.status,
        comments: comment ? [...this.comments(), this.note(comment)] : this.comments(),
      });
      this.offcanvas.close();
      void this.alerts.toast('Waitlist entry saved');
      return;
    }
    const rec = await this.store.createWaitlist({ ...fields, source: 'admin' });
    this.offcanvas.close(rec);
    void this.alerts.toast('Added to the waitlist');
  }

  async remove(): Promise<void> {
    const e = this.entry!;
    if (
      !(await this.alerts.confirmDelete(
        `Remove ${e.name} from the waitlist?`,
        'This cannot be undone.',
      ))
    )
      return;
    await this.store.deleteWaitlist(e.id);
    this.offcanvas.close();
    void this.alerts.toast('Removed from the waitlist');
  }
}
