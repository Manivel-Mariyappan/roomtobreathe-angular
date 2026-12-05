import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';
import { AdminAuth } from './admin-auth';

@Component({
  selector: 'app-admin-login',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <main class="admin-login" id="main">
      <div class="card admin-login-card"><div class="card-body p-4 p-md-5">
        <a routerLink="/" class="d-inline-block mb-4"><img src="assets/img/logo.png" alt="Room to Breathe" height="44"></a>
        <h1 class="h3 mb-1">Practice dashboard</h1>
        <p class="text-muted-rtb mb-4">Sign in to manage bookings, availability and enquiries.</p>
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate class="d-grid gap-3">
          <div><label class="form-label" for="a-email">Email</label>
            <input class="form-control" id="a-email" type="email" formControlName="email" autocomplete="username" required></div>
          <div><label class="form-label" for="a-pass">Password</label>
            <div class="input-group">
              <input class="form-control" id="a-pass" [type]="show() ? 'text' : 'password'" formControlName="password" autocomplete="current-password" required>
              <button class="btn btn-outline-primary" type="button" (click)="show.set(!show())" [attr.aria-pressed]="show()">{{ show() ? 'Hide' : 'Show' }}</button>
            </div></div>
          @if (error()) { <div class="form-status error" role="alert">{{ error() }}</div> }
          <button class="btn btn-primary" type="submit" [disabled]="busy()">{{ busy() ? 'Signing in…' : 'Sign in' }}</button>
        </form>
        <p class="small text-muted-rtb mt-4 mb-0">Demo sign-in for the JSON preview. Real authentication arrives with the backend.</p>
      </div></div>
    </main>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLogin {
  private readonly auth = inject(AdminAuth);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly show = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(FormBuilder).nonNullable.group({ email: ['', [Validators.required, Validators.email]], password: ['', Validators.required] });
  private attempts = 0;

  constructor() {
    inject(Title).setTitle('Sign in | Room to Breathe admin');
    inject(Meta).updateTag({ name: 'robots', content: 'noindex, nofollow' });
    if (this.auth.user()) this.router.navigateByUrl('/admin');
  }

  protected async submit() {
    if (this.form.invalid) { this.error.set('Please enter your email and password.'); return; }
    if (this.attempts >= 5) { this.error.set('Too many attempts. Please wait a minute and try again.'); setTimeout(() => (this.attempts = 0), 60000); return; }
    this.busy.set(true); this.error.set('');
    const { email, password } = this.form.getRawValue();
    const ok = await this.auth.login(email, password).catch(() => false);
    this.busy.set(false);
    if (!ok) { this.attempts++; this.error.set('That email and password do not match.'); return; }
    const next = this.route.snapshot.queryParamMap.get('next');
    this.router.navigateByUrl(next?.startsWith('/admin') ? next : '/admin');
  }
}
