import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { NgbActiveOffcanvas, NgbDateStruct, NgbInputDatepicker } from '@ng-bootstrap/ng-bootstrap';
import { NgSelectComponent } from '@ng-select/ng-select';
import { DataStore } from '../../../app/core/data-store';
import { addDays, todayIST } from '../../../app/core/availability';
import { EnquiryChannel } from '../../../app/data/models';
import { AdminAuthService } from '../../core/admin-auth.service';
import { AdminAlerts } from '../../core/alerts.service';
import { CHANNELS } from '../../core/labels';
import { fromStruct, toStruct } from '../../core/ngb-dates';
import { NumbersOnlyDirective } from '../../core/numbers-only.directive';
import { AdminCard } from '../../shared/admin-card';

const SUBJECTS = [
  'Booking a first session',
  'Question about services or fees',
  'Rescheduling an appointment',
  'Child or adolescent support',
  'Careers',
  'Something else',
];

// we need some way to get back to them
function phoneOrEmail(g: AbstractControl): ValidationErrors | null {
  const v = g.value as { mobile: string; email: string };
  return v.mobile || v.email ? null : { contact: true };
}

// For enquiries that arrive outside the website: a WhatsApp message, a call, a walk-in.
@Component({
  selector: 'app-enquiry-add',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    NgSelectComponent,
    NgbInputDatepicker,
    NumbersOnlyDirective,
    AdminCard,
  ],
  host: { class: 'd-flex flex-column h-100' },
  template: `
    <div class="offcanvas-header border-bottom bg-white">
      <h2 class="offcanvas-title h5 mb-0" id="enquiry-add-title">Add enquiry</h2>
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
      id="enquiry-add-form"
      novalidate
    >
      <admin-card
        heading="Enquiry"
        subtitle="Where it came from and what they asked"
        icon="✉"
        [required]="true"
      >
        <div class="row g-3">
          <div class="col-md-6">
            <label class="form-label" for="ea-channel">Received via</label>
            <ng-select
              labelForId="ea-channel"
              formControlName="channel"
              [items]="channels"
              bindLabel="label"
              bindValue="id"
              [clearable]="false"
              [searchable]="false"
            />
          </div>
          <div class="col-md-6">
            <label class="form-label" for="ea-subject">Subject</label>
            <ng-select
              labelForId="ea-subject"
              formControlName="subject"
              [items]="subjects"
              [clearable]="false"
              [searchable]="false"
            />
          </div>
          <div class="col-12">
            <label class="form-label" for="ea-msg">
              What they asked
              <span class="text-danger">*</span>
            </label>
            <textarea
              id="ea-msg"
              class="form-control"
              rows="4"
              formControlName="message"
              placeholder="Paste the WhatsApp message or note what was said"
              [class.is-invalid]="invalid('message')"
            ></textarea>
            <div class="invalid-feedback">Add the message or a short note.</div>
          </div>
        </div>
      </admin-card>
      <admin-card heading="Contact" icon="☺" [required]="true">
        <div class="row g-3">
          <div class="col-12">
            <label class="form-label" for="ea-name">
              Name
              <span class="text-danger">*</span>
            </label>
            <input
              id="ea-name"
              class="form-control"
              formControlName="name"
              [class.is-invalid]="invalid('name')"
            />
            <div class="invalid-feedback">Name is required.</div>
          </div>
          <div class="col-md-6">
            <label class="form-label" for="ea-mobile">Mobile / WhatsApp</label>
            <div class="input-group has-validation">
              <span class="input-group-text">+91</span>
              <input
                id="ea-mobile"
                class="form-control"
                formControlName="mobile"
                maxlength="10"
                appNumbersOnly
                [decimals]="0"
                placeholder="10-digit number"
                [class.is-invalid]="invalid('mobile') || needContact()"
              />
              <div class="invalid-feedback">Enter a 10-digit mobile number.</div>
            </div>
          </div>
          <div class="col-md-6">
            <label class="form-label" for="ea-email">Email</label>
            <input
              id="ea-email"
              type="email"
              class="form-control"
              formControlName="email"
              [class.is-invalid]="invalid('email') || needContact()"
            />
            <div class="invalid-feedback">Enter a valid email.</div>
          </div>
          @if (needContact()) {
            <div class="col-12 small text-danger">Add a mobile number or an email.</div>
          }
        </div>
      </admin-card>
      <admin-card heading="Next step" icon="⚑">
        <div class="row g-3">
          <div class="col-md-6">
            <label class="form-label" for="ea-follow">Follow up on</label>
            <div class="input-group">
              <input
                id="ea-follow"
                class="form-control"
                formControlName="followUp"
                ngbDatepicker
                #dp="ngbDatepicker"
                [minDate]="minDate"
                placeholder="dd-mm-yyyy"
                readonly
                (click)="dp.toggle()"
              />
              <button
                class="btn btn-outline-secondary btn-calendar"
                type="button"
                (click)="dp.toggle()"
                aria-label="Open calendar"
              ></button>
            </div>
          </div>
          <div class="col-md-6 d-flex align-items-end">
            <div class="form-check mb-2">
              <input
                class="form-check-input"
                type="checkbox"
                id="ea-replied"
                formControlName="replied"
              />
              <label class="form-check-label" for="ea-replied">Already replied</label>
            </div>
          </div>
        </div>
      </admin-card>
    </form>
    <div class="border-top bg-white p-3 d-flex gap-2">
      <button type="button" class="btn btn-outline-secondary ms-auto" (click)="offcanvas.dismiss()">
        Cancel
      </button>
      <button type="submit" form="enquiry-add-form" class="btn btn-primary px-4">
        Add enquiry
      </button>
    </div>
  `,
})
export class EnquiryAdd {
  private readonly store = inject(DataStore);
  private readonly fb = inject(FormBuilder);
  private readonly alerts = inject(AdminAlerts);
  private readonly auth = inject(AdminAuthService);
  readonly offcanvas = inject(NgbActiveOffcanvas);

  readonly channels = CHANNELS;
  readonly subjects = SUBJECTS;
  readonly minDate = toStruct(todayIST())!;
  readonly submitted = signal(false);

  readonly form = this.fb.group(
    {
      channel: this.fb.nonNullable.control<EnquiryChannel>('whatsapp'),
      subject: this.fb.nonNullable.control(SUBJECTS[0]),
      message: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(2000)]),
      name: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(80)]),
      mobile: this.fb.nonNullable.control('', Validators.pattern(/^(\d{10})?$/)),
      email: this.fb.nonNullable.control('', Validators.email),
      followUp: this.fb.control<NgbDateStruct | null>(toStruct(addDays(todayIST(), 1))),
      replied: this.fb.nonNullable.control(false),
    },
    { validators: phoneOrEmail },
  );

  invalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || this.submitted());
  }

  needContact(): boolean {
    return this.form.hasError('contact') && this.submitted();
  }

  async save(): Promise<void> {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      void this.alerts.error(
        'Please check the form',
        'A name, the message, and a mobile number or email are needed.',
      );
      return;
    }
    const v = this.form.getRawValue();
    const e = await this.store.createEnquiry({
      name: v.name.trim(),
      email: v.email.trim(),
      phone: v.mobile ? `+91 ${v.mobile.slice(0, 5)} ${v.mobile.slice(5)}` : '',
      subject: v.subject,
      message: v.message.trim(),
      replyBy: v.channel === 'whatsapp' ? 'WhatsApp' : v.mobile ? 'Phone' : 'Email',
      channel: v.channel,
    });
    const follow = fromStruct(v.followUp);
    if (v.replied || follow) {
      await this.store.updateEnquiry(e.id, {
        status: v.replied ? 'replied' : 'new',
        followUp: follow,
        comments: [
          {
            at: new Date().toISOString(),
            by: this.auth.currentUser()?.fullName || 'Admin',
            text: `Logged from ${CHANNELS.find((c) => c.id === v.channel)?.label}.`,
          },
        ],
      });
    }
    // hand back the saved record, with the follow-up and comment on it
    this.offcanvas.close(this.store.enquiries().find((x) => x.id === e.id) ?? e);
    void this.alerts.success('Enquiry added', `${e.name} · ${e.subject}`);
  }
}
