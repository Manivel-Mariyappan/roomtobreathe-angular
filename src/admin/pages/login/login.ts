import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Meta } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { DataStore } from '../../../app/core/data-store';
import { AdminAuthService } from '../../core/admin-auth.service';
import { AdminAlerts } from '../../core/alerts.service';

@Component({
  selector: 'app-admin-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class LoginPage {
  private readonly auth = inject(AdminAuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly store = inject(DataStore);
  private readonly alerts = inject(AdminAlerts);

  readonly next = input<string>();
  readonly error = signal('');
  readonly busy = signal(false);
  readonly submitted = signal(false);
  readonly showPassword = signal(false);
  private attempts = 0;

  readonly form = this.fb.nonNullable.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });

  constructor() {
    inject(Meta).updateTag({ name: 'robots', content: 'noindex' });
    if (this.auth.unlocked()) void this.router.navigateByUrl('/admin');
  }

  // Demo data lives in this browser, so a changed or disabled admin account can lock you out.
  // Remove this once sign-in moves to the backend.
  async restoreDemo(): Promise<void> {
    if (
      !(await this.alerts.confirm(
        'Restore the demo sign-in?',
        'The demo accounts (admin and frontdesk) are reset to the password in the README. Bookings and other data are not touched.',
        'Yes, restore',
      ))
    )
      return;
    await this.store.restoreDemoLogin();
    this.attempts = 0;
    this.error.set('');
    void this.alerts.toast('Demo sign-in restored');
  }

  async submit(): Promise<void> {
    this.submitted.set(true);
    this.error.set('');
    if (this.form.invalid) return;
    if (this.attempts >= 5) {
      this.error.set('Too many attempts. Please wait a minute and try again.');
      setTimeout(() => (this.attempts = 0), 60000);
      return;
    }
    this.busy.set(true);
    const { username, password } = this.form.getRawValue();
    const error = await this.auth.login(username, password);
    this.busy.set(false);
    if (error) {
      this.attempts++;
      this.error.set(error);
      return;
    }
    const target = this.next()?.startsWith('/admin') ? this.next()! : '/admin';
    void this.router.navigateByUrl(target);
  }
}
