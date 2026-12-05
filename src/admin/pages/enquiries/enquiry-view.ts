import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  NgbActiveOffcanvas,
  NgbDateStruct,
  NgbInputDatepicker,
  NgbOffcanvas,
} from '@ng-bootstrap/ng-bootstrap';
import { NgSelectComponent } from '@ng-select/ng-select';
import { DataStore } from '../../../app/core/data-store';
import { addDays, fmtDate, todayIST } from '../../../app/core/availability';
import { AdminNote, Enquiry, EnquiryStatus } from '../../../app/data/models';
import { AdminAuthService } from '../../core/admin-auth.service';
import { AdminAlerts } from '../../core/alerts.service';
import { ENQUIRY_STATUS, channelName } from '../../core/labels';
import { fromStruct, toStruct } from '../../core/ngb-dates';
import { AdminCard } from '../../shared/admin-card';
import { ClientHistory } from '../../shared/client-history';
import { sameClient } from '../../core/clients';
import { formatDateTime } from '../../shared/grid';
import { BookingForm } from '../bookings/booking-form';

// quick picks for when to get back to someone
const FOLLOW_UP_IN = [
  { days: 1, label: 'Tomorrow' },
  { days: 3, label: 'In 3 days' },
  { days: 7, label: 'In a week' },
];

@Component({
  selector: 'app-enquiry-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, NgSelectComponent, NgbInputDatepicker, AdminCard, ClientHistory],
  host: { class: 'd-flex flex-column h-100' },
  template: `
    <div class="offcanvas-header border-bottom bg-white">
      <h2 class="offcanvas-title h5 mb-0" id="enquiry-title">{{ enquiry.subject }}</h2>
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
      id="enquiry-form"
      novalidate
    >
      <div class="row g-3">
        <div class="col-lg-7">
          @if (enquiry.safety) {
            <div class="alert alert-danger" role="alert">
              <strong>Safety concern.</strong> On the assessment this person said they've had
              thoughts of self-harm or of not wanting to be alive in the last two weeks. Please
              contact them today, check they are safe, and share Tele-MANAS (14416) or 112 if
              needed. Note what was done in the comments.
            </div>
          }
          <admin-card
            heading="Message"
            [subtitle]="'Received ' + formatDateTime(enquiry.createdAt)"
            icon="✉"
          >
            <p class="mb-0" style="white-space: pre-line">{{ enquiry.message }}</p>
          </admin-card>

          <admin-card
            heading="Comments"
            subtitle="Calls, replies and anything to remember. Only visible in the admin."
            icon="✎"
          >
            <ol class="list-unstyled vstack gap-2 mb-3 small">
              @for (c of comments(); track c.at) {
                <li class="border rounded-3 bg-white p-2">
                  <div class="d-flex gap-2">
                    <span class="fw-semibold">{{ c.by }}</span>
                    <span class="text-body-secondary">{{ formatDateTime(c.at) }}</span>
                  </div>
                  <div style="white-space: pre-line">{{ c.text }}</div>
                </li>
              } @empty {
                <li class="text-body-secondary">No comments yet.</li>
              }
            </ol>
            <label class="form-label" for="e-comment">Add a comment</label>
            <textarea
              id="e-comment"
              class="form-control"
              rows="3"
              formControlName="comment"
              placeholder="e.g. Called back, prefers evening sessions. Will confirm after talking to her partner."
              [class.is-invalid]="form.controls.comment.invalid"
            ></textarea>
            <div class="invalid-feedback">Up to 1000 characters.</div>
            <div class="form-text">Saved with your name and the time when you press Save.</div>
          </admin-card>

          <admin-client-history
            [email]="enquiry.email"
            [phone]="enquiry.phone"
            [excludeId]="enquiry.id"
          />
        </div>

        <div class="col-lg-5">
          <admin-card heading="Contact" icon="☺">
            <dl class="row mb-0 small">
              <dt class="col-4 text-body-secondary fw-normal">Name</dt>
              <dd class="col-8">{{ enquiry.name }}</dd>
              @if (enquiry.email) {
                <dt class="col-4 text-body-secondary fw-normal">Email</dt>
                <dd class="col-8">
                  <a [href]="'mailto:' + enquiry.email">{{ enquiry.email }}</a>
                </dd>
              }
              @if (enquiry.phone) {
                <dt class="col-4 text-body-secondary fw-normal">Phone</dt>
                <dd class="col-8">
                  <a [href]="'tel:' + enquiry.phone">{{ enquiry.phone }}</a>
                </dd>
              }
              <dt class="col-4 text-body-secondary fw-normal">Came in via</dt>
              <dd class="col-8">{{ via() }}</dd>
              <dt class="col-4 text-body-secondary fw-normal">Prefers</dt>
              <dd class="col-8 mb-0">{{ enquiry.replyBy }}</dd>
            </dl>
            <div card-footer class="d-flex flex-wrap gap-2">
              @if (enquiry.email) {
                <a
                  class="btn btn-sm btn-primary"
                  [href]="reply()"
                  (click)="form.controls.status.setValue('replied')"
                  >Reply by email</a
                >
              }
              @if (enquiry.phone) {
                <a
                  class="btn btn-sm btn-outline-success"
                  [href]="whatsapp()"
                  target="_blank"
                  rel="noopener"
                  >WhatsApp</a
                >
              }
            </div>
          </admin-card>

          <admin-card heading="Follow-up" icon="⚑">
            <div class="vstack gap-3">
              <div>
                <label class="form-label" for="e-status">Status</label>
                <ng-select
                  labelForId="e-status"
                  formControlName="status"
                  [items]="statuses"
                  bindLabel="label"
                  bindValue="id"
                  [clearable]="false"
                  [searchable]="false"
                />
              </div>
              <div>
                <label class="form-label" for="e-follow">Follow up on</label>
                <div class="input-group">
                  <input
                    id="e-follow"
                    class="form-control"
                    formControlName="followUp"
                    ngbDatepicker
                    #dpf="ngbDatepicker"
                    [minDate]="minDate"
                    placeholder="dd-mm-yyyy"
                    readonly
                    (click)="dpf.toggle()"
                  />
                  <button
                    class="btn btn-outline-secondary btn-calendar"
                    type="button"
                    (click)="dpf.toggle()"
                    aria-label="Open calendar"
                  ></button>
                  @if (form.controls.followUp.value) {
                    <button
                      class="btn btn-outline-secondary"
                      type="button"
                      (click)="form.controls.followUp.setValue(null)"
                      aria-label="Clear follow-up"
                    >
                      ✕
                    </button>
                  }
                </div>
                <div class="d-flex flex-wrap gap-1 mt-2">
                  @for (q of quick; track q.days) {
                    <button
                      type="button"
                      class="btn btn-sm btn-outline-secondary"
                      (click)="followUpIn(q.days)"
                    >
                      {{ q.label }}
                    </button>
                  }
                </div>
                <div class="form-text">Due follow-ups are listed on the dashboard.</div>
              </div>
            </div>
          </admin-card>

          <admin-card heading="Booking" icon="▦">
            @if (bookedId(); as id) {
              <p class="small mb-0">
                Booked as <strong>{{ id }}</strong>.
              </p>
            } @else {
              <p class="small text-body-secondary">
                Ready to go ahead? Book the session with their details filled in.
              </p>
              <button type="button" class="btn btn-sm btn-outline-primary" (click)="book()">
                Book a session
              </button>
            }
          </admin-card>
        </div>
      </div>
    </form>
    <div class="border-top bg-white p-3 d-flex gap-2">
      <button type="button" class="btn btn-outline-danger" (click)="remove()">Delete</button>
      <button type="button" class="btn btn-outline-secondary ms-auto" (click)="offcanvas.dismiss()">
        Cancel
      </button>
      <button type="submit" form="enquiry-form" class="btn btn-primary px-4">Save</button>
    </div>
  `,
})
export class EnquiryView implements OnInit {
  private readonly store = inject(DataStore);
  private readonly alerts = inject(AdminAlerts);
  private readonly auth = inject(AdminAuthService);
  private readonly panels = inject(NgbOffcanvas);
  private readonly fb = inject(FormBuilder);
  readonly offcanvas = inject(NgbActiveOffcanvas);
  readonly formatDateTime = formatDateTime;
  readonly quick = FOLLOW_UP_IN;
  readonly minDate = toStruct(todayIST())!;
  readonly statuses = (Object.keys(ENQUIRY_STATUS) as EnquiryStatus[]).map((k) => ({
    id: k,
    label: ENQUIRY_STATUS[k].label,
  }));

  enquiry!: Enquiry;
  private readonly id = signal('');
  // live copy, so comments added elsewhere show up
  private readonly live = computed(() => this.store.enquiries().find((e) => e.id === this.id()));
  readonly comments = computed(() => [...(this.live()?.comments ?? [])].reverse());
  readonly bookedId = computed(() => this.live()?.bookingId ?? '');

  readonly form = this.fb.group({
    status: this.fb.nonNullable.control<EnquiryStatus>('new'),
    followUp: this.fb.control<NgbDateStruct | null>(null),
    comment: this.fb.nonNullable.control('', Validators.maxLength(1000)),
  });

  ngOnInit(): void {
    this.id.set(this.enquiry.id);
    this.form.patchValue({
      status: this.enquiry.status,
      followUp: toStruct(this.enquiry.followUp ?? ''),
    });
  }

  followUpIn(days: number): void {
    this.form.controls.followUp.setValue(toStruct(addDays(todayIST(), days)));
  }

  via(): string {
    return channelName(this.enquiry.channel || 'website');
  }

  reply(): string {
    const e = this.enquiry;
    const body = `Dear ${e.name.split(' ')[0]},\n\nThank you for getting in touch with Room to Breathe.\n\n\n\nWarm regards,\nRoom to Breathe\n\n> ${e.message.replace(/\n/g, '\n> ')}`;
    return `mailto:${e.email}?subject=${encodeURIComponent('Re: ' + e.subject)}&body=${encodeURIComponent(body)}`;
  }

  whatsapp(): string {
    const digits = this.enquiry.phone.replace(/\D/g, '').slice(-10);
    const text = `Hello ${this.enquiry.name.split(' ')[0]}, this is Room to Breathe replying to your message.`;
    return `https://wa.me/91${digits}?text=${encodeURIComponent(text)}`;
  }

  private changes(): Partial<Enquiry> {
    const v = this.form.getRawValue();
    const text = v.comment.trim();
    const note: AdminNote | null = text
      ? {
          at: new Date().toISOString(),
          by: this.auth.currentUser()?.fullName || this.auth.username() || 'Admin',
          text,
        }
      : null;
    return {
      status: v.status,
      followUp: v.status === 'archived' ? '' : fromStruct(v.followUp),
      comments: note ? [...(this.live()?.comments ?? []), note] : this.live()?.comments,
    };
  }

  async save(): Promise<void> {
    if (this.form.invalid) {
      void this.alerts.error('Please check the form', 'Comments can be up to 1000 characters.');
      return;
    }
    const patch = this.changes();
    await this.store.updateEnquiry(this.enquiry.id, patch);
    this.offcanvas.close();
    void this.alerts.toast(
      patch.followUp ? `Saved · follow up ${fmtDate(patch.followUp)}` : 'Enquiry updated',
    );
  }

  // keeps what was typed here, then opens a booking with the client's details
  async book(): Promise<void> {
    if (this.form.invalid) return;
    await this.store.updateEnquiry(this.enquiry.id, this.changes());
    this.offcanvas.dismiss();
    const ref = this.panels.open(BookingForm, {
      position: 'end',
      panelClass: 'rtb-offcanvas-xl',
      backdrop: 'static',
      ariaLabelledBy: 'booking-form-title',
    });
    const e = this.enquiry;
    // their latest booking fills in what the contact form didn't ask for
    const last = this.store
      .bookings()
      .filter((b) => sameClient(e, b))
      .at(-1);
    (ref.componentInstance as BookingForm).prefill = {
      name: e.name,
      email: e.email,
      phone: e.phone || last?.phone || '',
      sessionFor: last?.sessionFor,
      service: last?.service,
      mode: last?.mode,
      therapistId: last?.therapistId,
      enquiryId: e.id,
      firstSession: !this.store
        .bookings()
        .some((b) => sameClient(e, b) && b.status === 'completed'),
    };
  }

  async remove(): Promise<void> {
    if (
      !(await this.alerts.confirmDelete(
        'Delete this enquiry?',
        `${this.enquiry.name}: ${this.enquiry.subject}`,
      ))
    )
      return;
    await this.store.deleteEnquiry(this.enquiry.id);
    this.offcanvas.close();
    void this.alerts.toast('Enquiry deleted');
  }
}
