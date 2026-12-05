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
import { Router } from '@angular/router';
import { NgbActiveOffcanvas } from '@ng-bootstrap/ng-bootstrap';
import { NgSelectComponent } from '@ng-select/ng-select';
import { DataStore } from '../../../app/core/data-store';
import { DAY_KEYS } from '../../../app/core/availability';
import { CONCERNS } from '../../../app/data/content';
import { SessionMode, Therapist } from '../../../app/data/models';
import { AdminAlerts } from '../../core/alerts.service';
import { MODES } from '../../core/labels';
import { NumbersOnlyDirective } from '../../core/numbers-only.directive';
import { AdminCard } from '../../shared/admin-card';

const LANGUAGES = ['English', 'Tamil', 'Hindi', 'Telugu', 'Malayalam', 'Kannada'];

function oneMode(group: AbstractControl): ValidationErrors | null {
  return Object.values(group.value as Record<string, boolean>).some(Boolean)
    ? null
    : { none: true };
}

@Component({
  selector: 'app-therapist-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, NgSelectComponent, NumbersOnlyDirective, AdminCard],
  templateUrl: './therapist-form.html',
  host: { class: 'd-flex flex-column h-100' },
})
export class TherapistForm implements OnInit {
  private readonly store = inject(DataStore);
  private readonly fb = inject(FormBuilder);
  private readonly alerts = inject(AdminAlerts);
  private readonly router = inject(Router);
  readonly offcanvas = inject(NgbActiveOffcanvas);

  // null when adding
  therapist: Therapist | null = null;

  readonly submitted = signal(false);
  readonly modes = MODES;
  readonly languages = LANGUAGES;
  readonly focusAreas = CONCERNS.map((c) => c.name);
  readonly services = computed(() =>
    this.store.services().map((s) => ({
      id: s.slug,
      label: s.active ? s.name : `${s.name} (hidden)`,
      modes: s.modes,
    })),
  );

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    role: ['Counselling Psychologist', [Validators.required, Validators.maxLength(80)]],
    credentials: ['', Validators.maxLength(120)],
    rciNumber: ['', Validators.pattern(/^[A-Za-z0-9/ -]{0,30}$/)],
    bio: ['', Validators.required],
    focus: this.fb.nonNullable.control<string[]>([]),
    languages: this.fb.nonNullable.control<string[]>(['English']),
    services: this.fb.nonNullable.control<string[]>([], Validators.required),
    modes: this.fb.nonNullable.group(
      { online: [true], in_person: [false] } as Record<SessionMode, [boolean]>,
      { validators: oneMode },
    ),
    active: [true],
    order: this.fb.nonNullable.control<string | number>(1, [
      Validators.required,
      Validators.min(1),
    ]),
  });

  private readonly value = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });

  // in person is ticked, but none of the chosen services can be held in person
  readonly inPersonUnused = computed(() => {
    const v = this.value();
    if (!v.modes?.in_person) return false;
    return !this.services().some(
      (s) => v.services?.includes(s.id) && s.modes.includes('in_person'),
    );
  });

  readonly photo = signal('');
  readonly photoError = signal('');

  // a square, small jpeg is plenty for the website and keeps the saved data light
  async pickPhoto(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    this.photoError.set('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.photoError.set('Please choose an image file (JPG or PNG).');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      this.photoError.set('That image is over 8 MB. Please choose a smaller one.');
      return;
    }
    try {
      const img = await createImageBitmap(file);
      const side = Math.min(img.width, img.height);
      const size = Math.min(480, side);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      canvas
        .getContext('2d')!
        .drawImage(
          img,
          (img.width - side) / 2,
          (img.height - side) / 2,
          side,
          side,
          0,
          0,
          size,
          size,
        );
      this.photo.set(canvas.toDataURL('image/jpeg', 0.82));
    } catch {
      this.photoError.set("We couldn't read that image. Please try another one.");
    }
  }

  ngOnInit(): void {
    const t = this.therapist;
    this.photo.set(t?.photo ?? '');
    if (t) {
      this.form.patchValue({
        ...t,
        bio: t.bio.join('\n\n'),
        modes: { online: t.modes.includes('online'), in_person: t.modes.includes('in_person') },
      });
    } else {
      const all = this.store.therapists();
      this.form.patchValue({ order: all.length ? Math.max(...all.map((x) => x.order)) + 1 : 1 });
    }
  }

  // ng-select [addTag]: typed text becomes a new option
  readonly addTag = (text: string) => text.trim();

  invalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || this.submitted());
  }

  modesInvalid(): boolean {
    return this.form.controls.modes.invalid && this.submitted();
  }

  async save(): Promise<void> {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      void this.alerts.error(
        'Please check the form',
        'Name, role, a short bio, at least one service and at least one format are required.',
      );
      return;
    }
    const v = this.form.getRawValue();
    const name = v.name.trim();
    if (
      this.store
        .therapists()
        .some((x) => x.name.toLowerCase() === name.toLowerCase() && x.id !== this.therapist?.id)
    ) {
      void this.alerts.error('Name already in use', `There is already a therapist called ${name}.`);
      return;
    }
    const modes = (Object.keys(v.modes) as SessionMode[]).filter((m) => v.modes[m]);
    const record: Therapist = {
      id: this.therapist?.id ?? `th-${Date.now().toString(36)}`,
      name,
      role: v.role.trim(),
      credentials: v.credentials.trim(),
      rciNumber: v.rciNumber.trim(),
      photo: this.photo() || undefined,
      bio: v.bio
        .split(/\n\s*\n/)
        .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
        .filter(Boolean),
      focus: v.focus,
      languages: v.languages,
      services: v.services,
      modes,
      weekly: this.therapist?.weekly ?? Object.fromEntries(DAY_KEYS.map((d) => [d, []])),
      daysOff: this.therapist?.daysOff ?? [],
      active: v.active,
      order: Number(v.order) || 1,
      payoutPercent: this.therapist?.payoutPercent,
    };
    if (
      this.therapist &&
      !(await this.alerts.confirm('Save changes to this therapist?', record.name))
    )
      return;
    await this.store.saveTherapist(record);
    this.offcanvas.close(record);
    if (this.therapist) {
      void this.alerts.success('Therapist updated', record.name);
      return;
    }
    // a new therapist has no hours yet, so offer to set them now
    if (
      await this.alerts.confirm(
        'Therapist added',
        `${record.name} can't be booked until they have weekly hours. Set them now?`,
        'Set hours',
        'success',
      )
    )
      void this.router.navigate(['/admin/availability'], { queryParams: { therapist: record.id } });
  }
}
