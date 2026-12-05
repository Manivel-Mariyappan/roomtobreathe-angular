import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DataStore } from '../core/data-store';
import { todayIST } from '../core/availability';
import { AdminAuth, sha256 } from './admin-auth';
import { download } from './admin-ui';

@Component({
  selector: 'app-admin-settings',
  imports: [ReactiveFormsModule],
  template: `
    <div class="admin-head"><div><h1>Settings</h1><p class="text-muted-rtb m-0">Payments, your sign-in and your data.</p></div></div>
    <div class="row g-4">
      <div class="col-xl-6">
        <section class="admin-card">
          <h2 class="h5">Payments</h2>
          <form [formGroup]="payForm" (ngSubmit)="savePayments()" novalidate class="d-grid gap-3">
            <div>
              <label class="form-label small" for="s-key">Razorpay Key ID</label>
              <input class="form-control font-monospace" id="s-key" formControlName="razorpayKeyId" placeholder="rzp_test_XXXXXXXXXXXXXX" autocomplete="off" [class.is-invalid]="payForm.controls.razorpayKeyId.invalid">
              <div class="invalid-feedback">A Key ID starts with rzp_test_ or rzp_live_.</div>
              <div class="form-text">Razorpay Dashboard → Account &amp; Settings → API Keys. Paste only the <strong>Key ID</strong>. Never paste the Key Secret into the website.</div>
              @if (mode() === 'test') { <p class="small mt-2 mb-0"><span class="st-badge st-warn">Test mode</span> Checkout runs with no real money. Pay with UPI <code>success&#64;razorpay</code> or a Razorpay test card.</p> }
              @if (mode() === 'live') { <p class="small mt-2 mb-0 text-danger"><span class="st-badge st-bad">Live key</span> Live payments need the backend (order creation and signature verification) before launch. Use a test key until then.</p> }
              @if (mode() === 'off') { <p class="small mt-2 mb-0 text-muted-rtb">No key: bookings are saved as requests and clients are offered the payment link or UPI.</p> }
            </div>
            <div><label class="form-label small" for="s-upi">UPI ID for manual payments (optional)</label><input class="form-control" id="s-upi" formControlName="upiId" placeholder="name@bank"></div>
            <div><label class="form-label small" for="s-name">Name shown on checkout</label><input class="form-control" id="s-name" formControlName="businessName"></div>
            <div class="d-flex gap-2 align-items-center"><button class="btn btn-primary" type="submit">Save payments</button>@if (payMsg()) { <span class="small text-success" role="status">{{ payMsg() }}</span> }</div>
          </form>
        </section>
      </div>
      <div class="col-xl-6 d-grid gap-4 align-content-start">
        <section class="admin-card">
          <h2 class="h5">Sign-in</h2>
          <form [formGroup]="pwForm" (ngSubmit)="changePassword()" novalidate class="d-grid gap-3">
            <div><label class="form-label small" for="s-email">Admin email</label><input class="form-control" id="s-email" type="email" formControlName="email" autocomplete="username"></div>
            <div><label class="form-label small" for="s-cur">Current password</label><input class="form-control" id="s-cur" type="password" formControlName="current" autocomplete="current-password"></div>
            <div class="row g-2">
              <div class="col-md-6"><label class="form-label small" for="s-new">New password</label><input class="form-control" id="s-new" type="password" formControlName="next" autocomplete="new-password" minlength="10"></div>
              <div class="col-md-6"><label class="form-label small" for="s-new2">Repeat new password</label><input class="form-control" id="s-new2" type="password" formControlName="repeat" autocomplete="new-password"></div>
            </div>
            <div class="form-text">At least 10 characters. Leave the new password empty to change only the email.</div>
            @if (pwMsg()) { <div class="form-status" [class.error]="pwErr()" [class.success]="!pwErr()" role="status">{{ pwMsg() }}</div> }
            <div><button class="btn btn-primary" type="submit">Update sign-in</button></div>
          </form>
        </section>
        <section class="admin-card">
          <h2 class="h5">Data</h2>
          <p class="small text-muted-rtb">For now, data is kept in this browser and seeded from <code>public/data/*.json</code>. Export a backup regularly. The same JSON file can be imported into the backend later.</p>
          <div class="d-flex flex-wrap gap-2">
            <button class="btn btn-outline-primary" type="button" (click)="exportData()">Export JSON backup</button>
            <label class="btn btn-outline-primary mb-0">Import JSON<input type="file" accept="application/json,.json" class="d-none" (change)="importData($event)"></label>
            @if (confirmReset()) {
              <button class="btn btn-danger" type="button" (click)="reset()">Yes, reset everything</button>
              <button class="btn btn-light" type="button" (click)="confirmReset.set(false)">Cancel</button>
            } @else { <button class="btn btn-link text-danger" type="button" (click)="confirmReset.set(true)">Reset to demo data</button> }
          </div>
          @if (dataMsg()) { <p class="small mt-3 mb-0" role="status">{{ dataMsg() }}</p> }
          <p class="small text-muted-rtb mt-3 mb-0">{{ store.bookings().length }} bookings · {{ store.enquiries().length }} enquiries stored.</p>
        </section>
      </div>
    </div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminSettings {
  protected readonly store = inject(DataStore);
  private readonly auth = inject(AdminAuth);
  private readonly fb = inject(FormBuilder);
  private readonly s = this.store.settings()!;

  protected readonly payForm = this.fb.nonNullable.group({
    razorpayKeyId: [this.s.payments.razorpayKeyId, Validators.pattern(/^(rzp_(test|live)_[A-Za-z0-9]{8,})?$/)],
    upiId: [this.s.payments.upiId, Validators.pattern(/^([\w.-]+@[\w.-]+)?$/)],
    businessName: [this.s.payments.businessName, Validators.required],
  });
  protected readonly pwForm = this.fb.nonNullable.group({ email: [this.s.admin.email, [Validators.required, Validators.email]], current: ['', Validators.required], next: [''], repeat: [''] });
  protected readonly payMsg = signal('');
  protected readonly pwMsg = signal('');
  protected readonly pwErr = signal(false);
  protected readonly dataMsg = signal('');
  protected readonly confirmReset = signal(false);
  private readonly key = signal(this.s.payments.razorpayKeyId);
  protected readonly mode = computed(() => (this.key().startsWith('rzp_test_') ? 'test' : this.key().startsWith('rzp_live_') ? 'live' : 'off'));

  constructor() { this.payForm.controls.razorpayKeyId.valueChanges.subscribe((v) => this.key.set(v.trim())); }

  protected async savePayments() {
    if (this.payForm.invalid) return;
    const v = this.payForm.getRawValue();
    const cur = this.store.settings()!;
    await this.store.saveSettings({ ...cur, payments: { ...cur.payments, razorpayKeyId: v.razorpayKeyId.trim(), upiId: v.upiId.trim(), businessName: v.businessName.trim() } });
    this.payMsg.set('Saved');
  }

  protected async changePassword() {
    const v = this.pwForm.getRawValue();
    const cur = this.store.settings()!;
    const fail = (m: string) => { this.pwErr.set(true); this.pwMsg.set(m); };
    if (this.pwForm.invalid) return fail('Enter a valid email and your current password.');
    if ((await sha256(v.current)) !== cur.admin.passwordSha256) return fail('Your current password is not correct.');
    if (v.next && v.next.length < 10) return fail('The new password needs at least 10 characters.');
    if (v.next !== v.repeat) return fail('The new passwords do not match.');
    await this.store.saveSettings({ ...cur, admin: { email: v.email.trim(), passwordSha256: v.next ? await sha256(v.next) : cur.admin.passwordSha256 } });
    await this.auth.login(v.email, v.next || v.current);
    this.pwForm.patchValue({ current: '', next: '', repeat: '' });
    this.pwErr.set(false); this.pwMsg.set('Sign-in updated.');
  }

  protected exportData() { download(`room-to-breathe-data-${todayIST()}.json`, this.store.exportJson(), 'application/json'); this.dataMsg.set('Backup downloaded.'); }

  protected async importData(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try { await this.store.importJson(await file.text()); this.dataMsg.set(`Imported ${file.name}.`); }
    catch (e) { this.dataMsg.set(e instanceof Error ? e.message : 'Import failed.'); }
  }

  protected async reset() { await this.store.reset(); this.confirmReset.set(false); this.dataMsg.set('Demo data restored.'); }
}
