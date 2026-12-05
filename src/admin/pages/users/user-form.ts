import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { NgbActiveOffcanvas } from '@ng-bootstrap/ng-bootstrap';
import { NgSelectComponent } from '@ng-select/ng-select';
import { DataStore } from '../../../app/core/data-store';
import { AdminRole, AdminUser } from '../../../app/data/models';
import { ROLE_SUMMARY } from '../../core/access';
import { AdminAuthService } from '../../core/admin-auth.service';
import { AdminAlerts } from '../../core/alerts.service';
import { sha256Hex } from '../../core/hash';
import { NumbersOnlyDirective } from '../../core/numbers-only.directive';
import { AdminCard } from '../../shared/admin-card';

// Both fields may be empty when editing (keeps the current password).
function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const p = group.get('password')?.value as string;
  const c = group.get('confirmPassword')?.value as string;
  return p === c ? null : { mismatch: true };
}

@Component({
  selector: 'app-user-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, NgSelectComponent, NumbersOnlyDirective, AdminCard],
  templateUrl: './user-form.html',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
    }
  `,
})
export class UserForm implements OnInit {
  private readonly store = inject(DataStore);
  private readonly fb = inject(FormBuilder);
  private readonly alerts = inject(AdminAlerts);
  private readonly auth = inject(AdminAuthService);
  readonly offcanvas = inject(NgbActiveOffcanvas);

  // null when adding a new user
  user: AdminUser | null = null;

  readonly roles = (Object.keys(ROLE_SUMMARY) as AdminRole[]).map((value) => ({
    value,
    label: ROLE_SUMMARY[value],
  }));
  readonly therapists = computed(() =>
    this.store.therapists().map((t) => ({ id: t.id, label: t.name })),
  );
  readonly submitted = signal(false);
  readonly showPassword = signal(false);

  readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.maxLength(80)]],
    email: ['', Validators.email],
    mobile: ['', Validators.pattern(/^\d{10}$/)],
    username: ['', [Validators.required, Validators.pattern(/^[a-zA-Z0-9._]{3,30}$/)]],
    role: this.fb.nonNullable.control<AdminRole>('Front desk'),
    therapistId: this.fb.nonNullable.control(''),
    passwords: this.fb.nonNullable.group(
      { password: [''], confirmPassword: [''] },
      { validators: passwordsMatch },
    ),
  });

  ngOnInit(): void {
    // a Therapist login must be tied to one therapist, whose sessions it sees
    const link = this.form.controls.therapistId;
    const fit = (role: AdminRole) => {
      link.setValidators(role === 'Therapist' ? Validators.required : null);
      if (role !== 'Therapist') link.setValue('');
      link.updateValueAndValidity();
    };
    this.form.controls.role.valueChanges.subscribe(fit);
    const u = this.user;
    const password = this.form.controls.passwords.controls.password;
    if (u) {
      this.form.patchValue(u);
      password.setValidators(Validators.minLength(8));
      fit(u.role);
      link.setValue(u.therapistId ?? '');
    } else {
      password.setValidators([Validators.required, Validators.minLength(8)]);
    }
    password.updateValueAndValidity();
  }

  invalid(name: 'fullName' | 'email' | 'mobile' | 'username' | 'therapistId'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || this.submitted());
  }

  passwordInvalid(): boolean {
    const c = this.form.controls.passwords.controls.password;
    return c.invalid && (c.touched || this.submitted());
  }

  mismatch(): boolean {
    const g = this.form.controls.passwords;
    return g.hasError('mismatch') && (g.controls.confirmPassword.touched || this.submitted());
  }

  async save(): Promise<void> {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      void this.alerts.error(
        'Please check the form',
        'Some fields are missing or invalid. Please review the highlighted fields. A Therapist login needs a linked therapist.',
      );
      return;
    }
    const { passwords, ...v } = this.form.getRawValue();
    const username = v.username.toLowerCase();
    if (
      this.store
        .users()
        .some((u) => u.username.toLowerCase() === username && u.id !== this.user?.id)
    ) {
      void this.alerts.error(
        'Username already in use',
        `"${username}" is already used by another admin user.`,
      );
      return;
    }
    const owners = this.store
      .users()
      .filter((u) => u.role === 'Owner' && u.active && u.id !== this.user?.id);
    if (this.user?.role === 'Owner' && v.role !== 'Owner' && owners.length === 0) {
      void this.alerts.error(
        'Owner account required',
        'At least one active Owner account is required.',
      );
      return;
    }
    if (
      this.user &&
      !(await this.alerts.confirm('Update this user?', `${v.fullName} (${username})`))
    )
      return;
    const record: AdminUser = {
      id: this.user?.id ?? `usr-${Date.now().toString(36)}`,
      ...v,
      therapistId: v.role === 'Therapist' ? v.therapistId : undefined,
      fullName: v.fullName.trim(),
      username,
      active: this.user?.active ?? true,
      lastLogin: this.user?.lastLogin ?? null,
      createdAt: this.user?.createdAt ?? new Date().toISOString(),
      passwordSha256: passwords.password
        ? await sha256Hex(passwords.password)
        : this.user!.passwordSha256,
    };
    await this.store.upsertUser(record);
    // keep the session when the signed-in user renames their own account
    if (this.user && this.user.username === this.auth.username() && username !== this.user.username)
      this.auth.username.set(username);
    this.offcanvas.close(record);
    void this.alerts.success(
      this.user ? 'User updated' : 'User added',
      `${record.fullName} (${record.username})`,
    );
  }
}
