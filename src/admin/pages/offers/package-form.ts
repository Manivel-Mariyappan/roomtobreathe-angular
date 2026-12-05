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
import { NgbActiveOffcanvas } from '@ng-bootstrap/ng-bootstrap';
import { NgSelectComponent } from '@ng-select/ng-select';
import { DataStore } from '../../../app/core/data-store';
import { SessionPackage } from '../../../app/data/models';
import { AdminAlerts } from '../../core/alerts.service';
import { formatInr } from '../../core/labels';
import { NumbersOnlyDirective } from '../../core/numbers-only.directive';
import { AdminCard } from '../../shared/admin-card';

// A kind of package the practice sells, e.g. "Six-session course".
@Component({
  selector: 'app-package-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, NgSelectComponent, NumbersOnlyDirective, AdminCard],
  host: { class: 'd-flex flex-column h-100' },
  template: `
    <div class="offcanvas-header border-bottom bg-white">
      <h2 class="offcanvas-title h5 mb-0" id="package-form-title">
        {{ pkg ? 'Edit package' : 'New package' }}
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
      id="package-form"
      novalidate
    >
      <admin-card
        heading="Package"
        subtitle="What the client gets and pays"
        icon="%"
        [required]="true"
      >
        <div class="row g-3">
          <div class="col-12">
            <label class="form-label" for="p-name">Name <span class="text-danger">*</span></label>
            <input
              id="p-name"
              class="form-control"
              formControlName="name"
              placeholder="e.g. Six-session course"
              [class.is-invalid]="invalid('name')"
            />
            <div class="invalid-feedback">Give the package a name.</div>
          </div>
          <div class="col-md-6">
            <label class="form-label" for="p-service"
              >Service <span class="text-danger">*</span></label
            >
            <ng-select
              labelForId="p-service"
              formControlName="service"
              [items]="services()"
              bindLabel="name"
              bindValue="slug"
              [clearable]="false"
              [class.is-invalid]="invalid('service')"
            />
          </div>
          <div class="col-md-6">
            <label class="form-label" for="p-sessions"
              >Sessions <span class="text-danger">*</span></label
            >
            <input
              id="p-sessions"
              class="form-control"
              formControlName="sessions"
              appNumbersOnly
              [decimals]="0"
              [class.is-invalid]="invalid('sessions')"
            />
            <div class="invalid-feedback">Between 2 and 50 sessions.</div>
          </div>
          <div class="col-md-6">
            <label class="form-label" for="p-price"
              >Package price <span class="text-danger">*</span></label
            >
            <div class="input-group has-validation">
              <span class="input-group-text">₹</span>
              <input
                id="p-price"
                class="form-control"
                formControlName="price"
                appNumbersOnly
                [decimals]="0"
                [class.is-invalid]="invalid('price')"
              />
              <div class="invalid-feedback">Enter the total price.</div>
            </div>
            @if (saving(); as s) {
              <div class="form-text">
                {{ s.perSession }} a session instead of {{ s.full }}
                @if (s.percent > 0) {
                  ({{ s.percent }}% off)
                }
              </div>
            }
          </div>
          <div class="col-md-6">
            <label class="form-label" for="p-valid"
              >Valid for <span class="text-danger">*</span></label
            >
            <div class="input-group has-validation">
              <input
                id="p-valid"
                class="form-control"
                formControlName="validDays"
                appNumbersOnly
                [decimals]="0"
                [class.is-invalid]="invalid('validDays')"
              />
              <span class="input-group-text">days</span>
              <div class="invalid-feedback">Between 14 and 730 days.</div>
            </div>
          </div>
          <div class="col-12">
            <label class="form-label" for="p-note">Note</label>
            <input
              id="p-note"
              class="form-control"
              formControlName="note"
              placeholder="Who it suits, or the terms you explain to clients"
            />
          </div>
          <div class="col-12">
            <div class="form-check form-switch">
              <input
                class="form-check-input"
                type="checkbox"
                role="switch"
                id="p-active"
                formControlName="active"
              />
              <label class="form-check-label" for="p-active">Available to sell</label>
            </div>
          </div>
        </div>
      </admin-card>
    </form>
    <div class="border-top bg-white p-3 d-flex gap-2">
      <button type="button" class="btn btn-outline-secondary ms-auto" (click)="offcanvas.dismiss()">
        Cancel
      </button>
      <button type="submit" form="package-form" class="btn btn-primary px-4">Save package</button>
    </div>
  `,
})
export class PackageForm implements OnInit {
  private readonly store = inject(DataStore);
  private readonly alerts = inject(AdminAlerts);
  readonly offcanvas = inject(NgbActiveOffcanvas);

  pkg: SessionPackage | null = null;

  private readonly fb = inject(FormBuilder).nonNullable;
  readonly submitted = signal(false);
  readonly services = computed(() => this.store.services());
  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    service: ['', Validators.required],
    // number inputs hold text while typing
    sessions: this.fb.control<string | number>(6, [
      Validators.required,
      Validators.min(2),
      Validators.max(50),
    ]),
    price: this.fb.control<string | number>('', [Validators.required, Validators.min(1)]),
    validDays: this.fb.control<string | number>(120, [
      Validators.required,
      Validators.min(14),
      Validators.max(730),
    ]),
    note: ['', Validators.maxLength(200)],
    active: [true],
  });
  private readonly value = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });

  // per-session price compared with booking one at a time
  readonly saving = computed(() => {
    const v = this.value();
    const svc = this.store.services().find((s) => s.slug === v.service);
    const sessions = Number(v.sessions);
    const price = Number(v.price);
    if (!svc || !sessions || !price) return null;
    const per = price / sessions;
    return {
      perSession: formatInr(per),
      full: formatInr(svc.price),
      percent: Math.round((1 - per / svc.price) * 100),
    };
  });

  ngOnInit(): void {
    if (this.pkg) this.form.patchValue(this.pkg);
    else this.form.patchValue({ service: this.store.services()[0]?.slug ?? '' });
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
        'Name, service, sessions, price and validity are required.',
      );
      return;
    }
    const v = this.form.getRawValue();
    const rec: SessionPackage = {
      id: this.pkg?.id ?? `pk-${Date.now().toString(36)}`,
      name: v.name.trim(),
      service: v.service,
      sessions: Number(v.sessions),
      price: Number(v.price),
      validDays: Number(v.validDays),
      note: v.note.trim(),
      active: v.active,
    };
    await this.store.savePackage(rec);
    this.offcanvas.close(rec);
    void this.alerts.toast(this.pkg ? 'Package updated' : 'Package added');
  }
}
