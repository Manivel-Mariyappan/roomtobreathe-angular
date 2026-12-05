import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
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
import { codeUses, normaliseCode } from '../../../app/core/growth';
import { DiscountCode, DiscountType } from '../../../app/data/models';
import { AdminAlerts } from '../../core/alerts.service';
import { fromStruct, toStruct } from '../../core/ngb-dates';
import { NumbersOnlyDirective } from '../../core/numbers-only.directive';
import { AdminCard } from '../../shared/admin-card';

// a percentage can't go over 100, and the end date can't be before the start
function sensible(g: AbstractControl): ValidationErrors | null {
  const v = g.value as {
    type: DiscountType;
    value: string | number;
    validFrom: NgbDateStruct | null;
    validTo: NgbDateStruct | null;
  };
  const errors: ValidationErrors = {};
  if (v.type === 'percent' && Number(v.value) > 100) errors['percent'] = true;
  const from = fromStruct(v.validFrom);
  const to = fromStruct(v.validTo);
  if (from && to && to < from) errors['dates'] = true;
  return Object.keys(errors).length ? errors : null;
}

@Component({
  selector: 'app-discount-form',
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
      <h2 class="offcanvas-title h5 mb-0" id="discount-form-title">
        {{ discount ? 'Edit discount code' : 'New discount code' }}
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
      id="discount-form"
      novalidate
    >
      <admin-card
        heading="Code"
        subtitle="What clients type on the booking page"
        icon="%"
        [required]="true"
      >
        <div class="row g-3">
          <div class="col-md-6">
            <label class="form-label" for="d-code">Code <span class="text-danger">*</span></label>
            <input
              id="d-code"
              class="form-control text-uppercase"
              formControlName="code"
              placeholder="e.g. WELCOME10"
              autocomplete="off"
              [class.is-invalid]="invalid('code')"
            />
            <div class="invalid-feedback">3 to 20 letters and numbers, no spaces.</div>
            @if (discount) {
              <div class="form-text">Used {{ uses() }} time(s) so far.</div>
            }
          </div>
          <div class="col-md-6">
            <label class="form-label" for="d-type">Discount</label>
            <div class="input-group has-validation">
              <ng-select
                class="input-group-select"
                labelForId="d-type"
                formControlName="type"
                ariaLabel="Discount type"
                [items]="types"
                bindLabel="label"
                bindValue="value"
                [searchable]="false"
                [clearable]="false"
              />
              <input
                id="d-value"
                class="form-control"
                formControlName="value"
                appNumbersOnly
                [decimals]="0"
                aria-label="Amount"
                [class.is-invalid]="invalid('value') || (submitted() && form.hasError('percent'))"
              />
              <div class="invalid-feedback">
                {{
                  form.hasError('percent') ? 'A percentage can be at most 100.' : 'Enter an amount.'
                }}
              </div>
            </div>
          </div>
          <div class="col-12">
            <label class="form-label" for="d-services">Services</label>
            <ng-select
              labelForId="d-services"
              formControlName="services"
              [items]="services()"
              bindLabel="name"
              bindValue="slug"
              [multiple]="true"
              placeholder="Every service"
            />
          </div>
          <div class="col-12">
            <div class="form-check">
              <input
                class="form-check-input"
                type="checkbox"
                id="d-first"
                formControlName="firstSessionOnly"
              />
              <label class="form-check-label" for="d-first">First sessions only</label>
            </div>
          </div>
        </div>
      </admin-card>
      <admin-card heading="Limits" subtitle="Leave empty for no limit" icon="◷">
        <div class="row g-3">
          <div class="col-md-6">
            <label class="form-label" for="d-from">Valid from</label>
            <div class="input-group">
              <input
                id="d-from"
                class="form-control"
                formControlName="validFrom"
                ngbDatepicker
                #from="ngbDatepicker"
                placeholder="dd-mm-yyyy"
                readonly
                (click)="from.toggle()"
              />
              <button
                class="btn btn-outline-secondary btn-calendar"
                type="button"
                (click)="from.toggle()"
                aria-label="Open calendar"
              ></button>
            </div>
          </div>
          <div class="col-md-6">
            <label class="form-label" for="d-to">Valid until</label>
            <div class="input-group has-validation">
              <input
                id="d-to"
                class="form-control"
                formControlName="validTo"
                ngbDatepicker
                #to="ngbDatepicker"
                placeholder="dd-mm-yyyy"
                readonly
                (click)="to.toggle()"
                [class.is-invalid]="submitted() && form.hasError('dates')"
              />
              <button
                class="btn btn-outline-secondary btn-calendar"
                type="button"
                (click)="to.toggle()"
                aria-label="Open calendar"
              ></button>
              <div class="invalid-feedback">The end date is before the start date.</div>
            </div>
          </div>
          <div class="col-md-6">
            <label class="form-label" for="d-max">Maximum uses</label>
            <input
              id="d-max"
              class="form-control"
              formControlName="maxUses"
              appNumbersOnly
              [decimals]="0"
              placeholder="No limit"
            />
          </div>
          <div class="col-12">
            <label class="form-label" for="d-note">Who it's for</label>
            <input
              id="d-note"
              class="form-control"
              formControlName="note"
              placeholder="e.g. Referral partner: Dr. Rao's clinic"
            />
          </div>
          <div class="col-12">
            <div class="form-check form-switch">
              <input
                class="form-check-input"
                type="checkbox"
                role="switch"
                id="d-active"
                formControlName="active"
              />
              <label class="form-check-label" for="d-active">Active</label>
            </div>
          </div>
        </div>
      </admin-card>
      @if (preview(); as p) {
        <p class="small text-body-secondary mb-0">{{ p }}</p>
      }
    </form>
    <div class="border-top bg-white p-3 d-flex gap-2">
      <button type="button" class="btn btn-outline-secondary ms-auto" (click)="offcanvas.dismiss()">
        Cancel
      </button>
      <button type="submit" form="discount-form" class="btn btn-primary px-4">Save code</button>
    </div>
  `,
})
export class DiscountForm implements OnInit {
  private readonly store = inject(DataStore);
  private readonly alerts = inject(AdminAlerts);
  private readonly fb = inject(FormBuilder).nonNullable;
  readonly offcanvas = inject(NgbActiveOffcanvas);

  discount: DiscountCode | null = null;

  readonly types = [
    { value: 'percent', label: '% off' },
    { value: 'flat', label: '₹ off' },
  ];
  readonly submitted = signal(false);
  readonly services = computed(() => this.store.services());
  readonly form = this.fb.group(
    {
      code: ['', [Validators.required, Validators.pattern(/^\s*[A-Za-z0-9]{3,20}\s*$/)]],
      type: this.fb.control<DiscountType>('percent'),
      value: this.fb.control<string | number>(10, [Validators.required, Validators.min(1)]),
      services: this.fb.control<string[]>([]),
      firstSessionOnly: [false],
      validFrom: this.fb.control<NgbDateStruct | null>(null),
      validTo: this.fb.control<NgbDateStruct | null>(null),
      maxUses: this.fb.control<string | number>(''),
      note: ['', Validators.maxLength(120)],
      active: [true],
    },
    { validators: sensible },
  );
  private readonly value = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });

  readonly uses = computed(() =>
    this.discount ? codeUses(this.discount.code, this.store.bookings()) : 0,
  );

  // e.g. "Individual Therapy: ₹2,000 becomes ₹1,800"
  readonly preview = computed(() => {
    const v = this.value();
    const svc = this.store
      .services()
      .find((s) => !v.services?.length || v.services.includes(s.slug));
    const amount = Number(v.value);
    if (!svc || !amount) return '';
    const off =
      v.type === 'percent'
        ? Math.round((svc.price * Math.min(amount, 100)) / 100)
        : Math.min(amount, svc.price);
    return `Example: ${svc.name} at ₹${svc.price.toLocaleString('en-IN')} becomes ₹${(svc.price - off).toLocaleString('en-IN')}.`;
  });

  ngOnInit(): void {
    const d = this.discount;
    if (!d) return;
    this.form.patchValue({
      ...d,
      validFrom: toStruct(d.validFrom),
      validTo: toStruct(d.validTo),
      maxUses: d.maxUses || '',
    });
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
        'A code and the discount amount are required.',
      );
      return;
    }
    const v = this.form.getRawValue();
    const code = normaliseCode(v.code);
    const taken = this.store
      .discounts()
      .some((d) => d.code === code && d.code !== this.discount?.code);
    if (taken || this.store.clientPackages().some((p) => p.id === code)) {
      void this.alerts.error('Code already in use', `${code} is already a code. Choose another.`);
      return;
    }
    // renaming a used code would orphan the bookings that used it
    if (this.discount && code !== this.discount.code && this.uses()) {
      void this.alerts.error(
        "Can't rename this code",
        'Bookings already use it. Make it inactive and add a new code instead.',
      );
      return;
    }
    const rec: DiscountCode = {
      code,
      type: v.type,
      value: Number(v.value),
      services: v.services,
      firstSessionOnly: v.firstSessionOnly,
      validFrom: fromStruct(v.validFrom),
      validTo: fromStruct(v.validTo),
      maxUses: Number(v.maxUses) || 0,
      note: v.note.trim(),
      active: v.active,
    };
    await this.store.saveDiscount(rec, this.discount?.code);
    this.offcanvas.close(rec);
    void this.alerts.toast(this.discount ? 'Code updated' : 'Code added');
  }
}
