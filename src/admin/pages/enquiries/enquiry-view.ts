import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { NgbActiveOffcanvas } from '@ng-bootstrap/ng-bootstrap';
import { NgSelectComponent } from '@ng-select/ng-select';
import { DataStore } from '../../../app/core/data-store';
import { Enquiry, EnquiryStatus } from '../../../app/data/models';
import { AdminAlerts } from '../../core/alerts.service';
import { ENQUIRY_STATUS } from '../../core/labels';
import { AdminCard } from '../../shared/admin-card';
import { formatDateTime } from '../../shared/grid';

@Component({
  selector: 'app-enquiry-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, NgSelectComponent, AdminCard],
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
      <admin-card
        heading="Message"
        [subtitle]="'Received ' + formatDateTime(enquiry.createdAt)"
        icon="✉"
      >
        <p class="mb-0" style="white-space: pre-line">{{ enquiry.message }}</p>
      </admin-card>
      <admin-card heading="Contact" icon="☺">
        <dl class="row mb-0 small">
          <dt class="col-4 text-body-secondary fw-normal">Name</dt>
          <dd class="col-8">{{ enquiry.name }}</dd>
          <dt class="col-4 text-body-secondary fw-normal">Email</dt>
          <dd class="col-8">
            <a [href]="'mailto:' + enquiry.email">{{ enquiry.email }}</a>
          </dd>
          @if (enquiry.phone) {
            <dt class="col-4 text-body-secondary fw-normal">Phone</dt>
            <dd class="col-8">
              <a [href]="'tel:' + enquiry.phone">{{ enquiry.phone }}</a>
            </dd>
          }
          <dt class="col-4 text-body-secondary fw-normal">Prefers</dt>
          <dd class="col-8 mb-0">{{ enquiry.replyBy }}</dd>
        </dl>
        <div card-footer class="d-flex gap-2">
          <a
            class="btn btn-sm btn-primary"
            [href]="reply()"
            (click)="form.controls.status.setValue('replied')"
            >Reply by email</a
          >
        </div>
      </admin-card>
      <admin-card heading="Status" icon="⚑">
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
      </admin-card>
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
  readonly offcanvas = inject(NgbActiveOffcanvas);
  readonly formatDateTime = formatDateTime;
  readonly statuses = (Object.keys(ENQUIRY_STATUS) as EnquiryStatus[]).map((k) => ({
    id: k,
    label: ENQUIRY_STATUS[k].label,
  }));

  enquiry!: Enquiry;
  readonly form = inject(FormBuilder).nonNullable.group({ status: 'new' as EnquiryStatus });

  ngOnInit(): void {
    this.form.patchValue({ status: this.enquiry.status });
  }

  reply(): string {
    const e = this.enquiry;
    const body = `Dear ${e.name.split(' ')[0]},\n\nThank you for getting in touch with Room to Breathe.\n\n\n\nWarm regards,\nRoom to Breathe\n\n> ${e.message.replace(/\n/g, '\n> ')}`;
    return `mailto:${e.email}?subject=${encodeURIComponent('Re: ' + e.subject)}&body=${encodeURIComponent(body)}`;
  }

  async save(): Promise<void> {
    await this.store.updateEnquiry(this.enquiry.id, { status: this.form.getRawValue().status });
    this.offcanvas.close();
    void this.alerts.toast('Enquiry updated');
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
