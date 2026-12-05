import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgbActiveOffcanvas, NgbDateStruct, NgbInputDatepicker } from '@ng-bootstrap/ng-bootstrap';
import { NgSelectComponent } from '@ng-select/ng-select';
import { DataStore } from '../../../app/core/data-store';
import { addDays, fmtDate, fmtTime, todayIST } from '../../../app/core/availability';
import { creditsUsed, packageState } from '../../../app/core/growth';
import { ClientPackage } from '../../../app/data/models';
import { AdminAlerts } from '../../core/alerts.service';
import { BOOKING_STATUS, PAYMENT_METHODS, formatInr, tenDigits } from '../../core/labels';
import { Lookups } from '../../core/lookups';
import { fromStruct, toStruct } from '../../core/ngb-dates';
import { NumbersOnlyDirective } from '../../core/numbers-only.directive';
import { AdminCard } from '../../shared/admin-card';
import { formatDateTime } from '../../shared/grid';

// Sell a package to a client, or look after one they already have.
@Component({
  selector: 'app-client-package-form',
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
      <h2 class="offcanvas-title h5 mb-0" id="client-package-title">
        @if (record) {
          Package {{ record.id }}
        } @else {
          Sell a package
        }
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
      id="client-package-form"
      novalidate
    >
      <div class="row g-3">
        <div class="col-lg-7">
          <admin-card heading="Package" icon="%" [required]="true">
            <div class="row g-3">
              <div class="col-12">
                <label class="form-label" for="cp-package"
                  >Package <span class="text-danger">*</span></label
                >
                <ng-select
                  labelForId="cp-package"
                  formControlName="packageId"
                  [items]="packages()"
                  bindLabel="label"
                  bindValue="id"
                  [clearable]="false"
                  [readonly]="!!record"
                  [class.is-invalid]="invalid('packageId')"
                />
              </div>
              <div class="col-md-6">
                <label class="form-label" for="cp-amount">Price paid</label>
                <div class="input-group">
                  <span class="input-group-text">₹</span>
                  <input
                    id="cp-amount"
                    class="form-control"
                    formControlName="amount"
                    appNumbersOnly
                    [decimals]="0"
                  />
                </div>
              </div>
              <div class="col-md-6">
                <label class="form-label" for="cp-expires">Use by</label>
                <div class="input-group">
                  <input
                    id="cp-expires"
                    class="form-control"
                    formControlName="expires"
                    ngbDatepicker
                    #dp="ngbDatepicker"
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
            </div>
          </admin-card>
          <admin-card heading="Client" icon="☺" [required]="true">
            <div class="row g-3">
              <div class="col-12">
                <label class="form-label" for="cp-name"
                  >Name <span class="text-danger">*</span></label
                >
                <input
                  id="cp-name"
                  class="form-control"
                  formControlName="name"
                  [class.is-invalid]="invalid('name')"
                />
                <div class="invalid-feedback">Name is required.</div>
              </div>
              <div class="col-md-6">
                <label class="form-label" for="cp-mobile"
                  >Mobile / WhatsApp <span class="text-danger">*</span></label
                >
                <div class="input-group has-validation">
                  <span class="input-group-text">+91</span>
                  <input
                    id="cp-mobile"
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
                <label class="form-label" for="cp-email"
                  >Email <span class="text-danger">*</span></label
                >
                <input
                  id="cp-email"
                  type="email"
                  class="form-control"
                  formControlName="email"
                  [class.is-invalid]="invalid('email')"
                />
                <div class="invalid-feedback">Enter a valid email.</div>
              </div>
              <div class="col-12">
                <label class="form-label" for="cp-notes">Notes</label>
                <input id="cp-notes" class="form-control" formControlName="notes" />
              </div>
            </div>
          </admin-card>
        </div>
        <div class="col-lg-5">
          <admin-card heading="Payment" icon="₹">
            <div class="row g-3">
              <div class="col-12">
                <label class="form-label" for="cp-status">Status</label>
                <ng-select
                  labelForId="cp-status"
                  formControlName="paymentStatus"
                  [items]="payStatuses"
                  bindLabel="label"
                  bindValue="value"
                  [searchable]="false"
                  [clearable]="false"
                />
              </div>
              @if (form.controls.paymentStatus.value !== 'unpaid') {
                <div class="col-md-6">
                  <label class="form-label" for="cp-method">Method</label>
                  <ng-select
                    labelForId="cp-method"
                    formControlName="paymentMethod"
                    [items]="methods"
                    bindLabel="label"
                    bindValue="value"
                    [searchable]="false"
                    [clearable]="false"
                  />
                </div>
                <div class="col-md-6">
                  <label class="form-label" for="cp-ref">Reference</label>
                  <input id="cp-ref" class="form-control" formControlName="paymentReference" />
                </div>
              }
            </div>
            <div card-footer>Credits can only be used once the package is paid.</div>
          </admin-card>
          @if (record) {
            <admin-card
              heading="Sessions used"
              [subtitle]="used() + ' of ' + record.sessions + ' used · ' + stateLabel()"
              icon="✎"
            >
              @if (sessions().length) {
                <ul class="list-unstyled small mb-0 vstack gap-1">
                  @for (b of sessions(); track b.id) {
                    <li>
                      <strong>{{ b.id }}</strong> · {{ fmtDate(b.date) }}, {{ fmtTime(b.time) }} ·
                      {{ statusLabel(b.status) }}
                    </li>
                  }
                </ul>
              } @else {
                <p class="small text-body-secondary mb-0">
                  No sessions booked with this package yet.
                </p>
              }
              <div card-footer class="d-flex flex-wrap gap-2">
                <a
                  class="btn btn-sm btn-outline-success"
                  [href]="whatsapp()"
                  target="_blank"
                  rel="noopener"
                >
                  Send code on WhatsApp
                </a>
              </div>
            </admin-card>
          }
          <p class="small text-body-secondary">
            The client books on the website as usual and types the package code
            @if (record) {
              <strong>{{ record.id }}</strong>
            }
            in the code box. The front desk can also pick the package when adding a booking.
          </p>
        </div>
      </div>
    </form>
    <div class="border-top bg-white p-3 d-flex gap-2">
      @if (record && !used()) {
        <button type="button" class="btn btn-outline-danger" (click)="remove()">Delete</button>
      }
      <button type="button" class="btn btn-outline-secondary ms-auto" (click)="offcanvas.dismiss()">
        Cancel
      </button>
      <button type="submit" form="client-package-form" class="btn btn-primary px-4">
        {{ record ? 'Save' : 'Sell package' }}
      </button>
    </div>
  `,
})
export class ClientPackageForm implements OnInit {
  private readonly store = inject(DataStore);
  private readonly alerts = inject(AdminAlerts);
  private readonly names = inject(Lookups);
  private readonly fb = inject(FormBuilder).nonNullable;
  readonly offcanvas = inject(NgbActiveOffcanvas);

  record: ClientPackage | null = null;

  readonly fmtDate = fmtDate;
  readonly fmtTime = fmtTime;
  readonly formatDateTime = formatDateTime;
  readonly methods = PAYMENT_METHODS;
  readonly payStatuses = [
    { value: 'unpaid', label: 'Not paid yet' },
    { value: 'paid', label: 'Paid' },
    { value: 'refunded', label: 'Refunded' },
  ];
  readonly submitted = signal(false);

  readonly packages = computed(() =>
    this.store
      .packages()
      .filter((p) => p.active || p.id === this.record?.packageId)
      .map((p) => ({
        id: p.id,
        label: `${p.name} · ${p.sessions} × ${this.names.serviceName(p.service)} · ${formatInr(p.price)}`,
      })),
  );

  readonly form = this.fb.group({
    packageId: ['', Validators.required],
    amount: this.fb.control<string | number>(''),
    expires: this.fb.control<NgbDateStruct | null>(null),
    name: ['', [Validators.required, Validators.maxLength(80)]],
    mobile: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]],
    email: ['', [Validators.required, Validators.email]],
    notes: [''],
    paymentStatus: this.fb.control<'unpaid' | 'paid' | 'refunded'>('paid'),
    paymentMethod: ['upi'],
    paymentReference: [''],
  });

  readonly sessions = computed(() =>
    this.record ? this.store.bookings().filter((b) => b.packageId === this.record!.id) : [],
  );
  readonly used = computed(() =>
    this.record ? creditsUsed(this.record, this.store.bookings()) : 0,
  );

  ngOnInit(): void {
    const r = this.record;
    if (r) {
      this.form.patchValue({
        packageId: r.packageId,
        amount: r.amount,
        expires: toStruct(r.expires),
        name: r.name,
        mobile: tenDigits(r.phone),
        email: r.email,
        notes: r.notes,
        paymentStatus: r.payment.status,
        paymentMethod: r.payment.method || 'upi',
        paymentReference: r.payment.reference,
      });
    }
    // choosing a package fills in its price and use-by date
    this.form.controls.packageId.valueChanges.subscribe((id) => {
      const p = this.store.packages().find((x) => x.id === id);
      if (!p || this.record) return;
      this.form.patchValue({
        amount: p.price,
        expires: toStruct(addDays(todayIST(), p.validDays)),
      });
    });
  }

  stateLabel(): string {
    if (!this.record) return '';
    const labels = { unpaid: 'not paid', expired: 'expired', used: 'all used', active: 'active' };
    return labels[packageState(this.record, this.store.bookings())];
  }

  statusLabel(s: keyof typeof BOOKING_STATUS): string {
    return BOOKING_STATUS[s].label;
  }

  invalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || this.submitted());
  }

  whatsapp(): string {
    const r = this.record!;
    const text = `Hello ${r.name.split(' ')[0]}, your Room to Breathe package code is ${r.id}. When you book on our website, type it in the code box and the session is covered. Sessions left: ${r.sessions - this.used()}. Use by ${fmtDate(r.expires)}.`;
    return `https://wa.me/91${tenDigits(r.phone)}?text=${encodeURIComponent(text)}`;
  }

  async save(): Promise<void> {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      void this.alerts.error(
        'Please check the form',
        'Package, name, mobile and email are required.',
      );
      return;
    }
    const v = this.form.getRawValue();
    const p = this.store.packages().find((x) => x.id === v.packageId)!;
    const prev = this.record?.payment;
    const fields = {
      packageId: p.id,
      service: p.service,
      sessions: this.record?.sessions ?? p.sessions,
      amount: Number(v.amount) || p.price,
      expires: fromStruct(v.expires) || addDays(todayIST(), p.validDays),
      name: v.name.trim(),
      email: v.email.trim(),
      phone: `+91 ${v.mobile.slice(0, 5)} ${v.mobile.slice(5)}`,
      notes: v.notes.trim(),
      payment: {
        status: v.paymentStatus,
        method: v.paymentStatus === 'unpaid' ? '' : v.paymentMethod,
        reference: v.paymentReference.trim(),
        paidAt: v.paymentStatus === 'unpaid' ? '' : prev?.paidAt || new Date().toISOString(),
      },
    };
    if (this.record) {
      await this.store.updateClientPackage(this.record.id, fields);
      this.offcanvas.close();
      void this.alerts.toast('Package saved');
      return;
    }
    const rec = await this.store.createClientPackage(fields);
    this.offcanvas.close(rec);
    void this.alerts.success(
      'Package sold',
      `${rec.name} · code ${rec.id}. Share the code so they can book with it.`,
    );
  }

  async remove(): Promise<void> {
    const r = this.record!;
    if (
      !(await this.alerts.confirmDelete(
        `Delete package ${r.id}?`,
        `${r.name} · no sessions have been used.`,
      ))
    )
      return;
    await this.store.deleteClientPackage(r.id);
    this.offcanvas.close();
    void this.alerts.toast('Package deleted');
  }
}
