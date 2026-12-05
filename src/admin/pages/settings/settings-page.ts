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
import { DataStore } from '../../../app/core/data-store';
import { todayIST } from '../../../app/core/availability';
import { AdminAlerts } from '../../core/alerts.service';
import { NumbersOnlyDirective } from '../../core/numbers-only.directive';
import { AdminCard } from '../../shared/admin-card';
import { UiOnlyNote } from '../../shared/ui-only-note';

@Component({
  selector: 'app-settings-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, NumbersOnlyDirective, AdminCard, UiOnlyNote],
  templateUrl: './settings-page.html',
  styles: `
    /* read-only explanation, tinted so it doesn't look like a field */
    .payment-summary {
      color: #e2e8f0;
      background: linear-gradient(135deg, #062a20 0%, #0b4f3d 100%);
    }
    .payment-summary .text-body-secondary {
      color: #b9cdbf !important;
    }
    .payment-summary strong {
      color: #f0c4ac;
    }
  `,
})
export class SettingsPage implements OnInit {
  readonly store = inject(DataStore);
  private readonly fb = inject(FormBuilder);
  private readonly alerts = inject(AdminAlerts);

  readonly submitted = signal(false);

  readonly form = this.fb.nonNullable.group({
    razorpayKeyId: ['', Validators.pattern(/^(rzp_(test|live)_[A-Za-z0-9]{8,})?$/)],
    upiId: ['', Validators.pattern(/^([\w.-]{2,}@[a-zA-Z]{2,})?$/)],
    businessName: ['', [Validators.required, Validators.maxLength(40)]],
    themeColor: ['#1f3d33', [Validators.required, Validators.pattern(/^#[0-9a-fA-F]{6}$/)]],
    location: ['', Validators.maxLength(80)],
    address: ['', Validators.maxLength(300)],
    mapUrl: ['', Validators.pattern(/^(https:\/\/\S+)?$/)],
    note: ['', Validators.maxLength(200)],
    rooms: this.fb.nonNullable.control<string | number>(1, [
      Validators.required,
      Validators.min(1),
      Validators.max(20),
    ]),
  });

  // the area is required while any service can be booked in person
  readonly offersInPerson = computed(() =>
    this.store.services().some((s) => s.active && s.modes.includes('in_person')),
  );

  private readonly value = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });
  readonly mode = computed(() => {
    const k = (this.value().razorpayKeyId ?? '').trim();
    return k.startsWith('rzp_test_') ? 'test' : k.startsWith('rzp_live_') ? 'live' : 'off';
  });

  ngOnInit(): void {
    const s = this.store.settings();
    if (!s) return;
    const p = s.payments;
    this.form.patchValue({
      razorpayKeyId: p.razorpayKeyId,
      upiId: p.upiId,
      businessName: p.businessName,
      themeColor: p.themeColor || '#1f3d33',
      ...s.inPerson,
    });
    const loc = this.form.controls.location;
    loc.setValidators(
      this.offersInPerson()
        ? [Validators.required, Validators.maxLength(80)]
        : Validators.maxLength(80),
    );
    loc.updateValueAndValidity();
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
        'The Key ID starts with rzp_test_ or rzp_live_, the UPI ID looks like name@bank, the checkout name and colour are required, and the in-person area is needed while a service is offered in person.',
      );
      return;
    }
    if (
      this.mode() === 'live' &&
      !(await this.alerts.confirm(
        'Use a live Razorpay key?',
        'Live payments need the backend to create orders and verify payments before launch. Use a test key until then.',
        'Use live key',
        'warning',
      ))
    )
      return;
    if (
      !(await this.alerts.confirm(
        'Save practice settings?',
        'The booking page uses them straight away in this browser.',
      ))
    )
      return;
    const v = this.form.getRawValue();
    const cur = this.store.settings()!;
    await this.store.saveSettings({
      ...cur,
      payments: {
        ...cur.payments,
        razorpayKeyId: v.razorpayKeyId.trim(),
        upiId: v.upiId.trim(),
        businessName: v.businessName.trim(),
        themeColor: v.themeColor,
      },
      inPerson: {
        location: v.location.trim(),
        address: v.address.trim(),
        mapUrl: v.mapUrl.trim(),
        note: v.note.trim(),
        rooms: Number(v.rooms) || 1,
      },
    });
    this.form.markAsPristine();
    void this.alerts.success('Settings saved');
  }

  exportData(): void {
    const blob = new Blob([this.store.exportJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `room-to-breathe-data-${todayIST()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    void this.alerts.toast('Backup downloaded');
  }

  async importData(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (
      !(await this.alerts.confirm(
        `Import ${file.name}?`,
        'All bookings, enquiries and settings in this browser are replaced by the file.',
        'Yes, import',
        'warning',
      ))
    )
      return;
    try {
      await this.store.importJson(await file.text());
      this.ngOnInit();
      void this.alerts.success('Data imported', file.name);
    } catch (e) {
      void this.alerts.error(
        'Import failed',
        e instanceof Error ? e.message : 'The file could not be read.',
      );
    }
  }

  async reset(): Promise<void> {
    if (
      !(await this.alerts.confirmDelete(
        'Reset to the demo data?',
        'Everything saved in this browser is replaced by the files in public/data. Export a backup first.',
      ))
    )
      return;
    await this.store.reset();
    this.ngOnInit();
    void this.alerts.toast('Demo data restored');
  }
}
