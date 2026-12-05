import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { NgbActiveOffcanvas } from '@ng-bootstrap/ng-bootstrap';
import { NgSelectComponent } from '@ng-select/ng-select';
import { DataStore } from '../../../app/core/data-store';
import { Service, SessionMode } from '../../../app/data/models';
import { ICONS } from '../../../app/shared/icons';
import { AdminAlerts } from '../../core/alerts.service';
import { MODES } from '../../core/labels';
import { NumbersOnlyDirective } from '../../core/numbers-only.directive';
import { AdminCard } from '../../shared/admin-card';

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
const lines = (text: string) =>
  text
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);
// paragraphs are separated by an empty line
const paragraphs = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean);

function oneMode(group: AbstractControl): ValidationErrors | null {
  const v = group.value as Record<string, boolean>;
  return Object.values(v).some(Boolean) ? null : { none: true };
}

@Component({
  selector: 'app-service-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, NgSelectComponent, NumbersOnlyDirective, AdminCard],
  templateUrl: './service-form.html',
  host: { class: 'd-flex flex-column h-100' },
})
export class ServiceForm implements OnInit {
  private readonly store = inject(DataStore);
  private readonly fb = inject(FormBuilder);
  private readonly alerts = inject(AdminAlerts);
  readonly offcanvas = inject(NgbActiveOffcanvas);

  // null when adding
  service: Service | null = null;

  readonly submitted = signal(false);
  readonly modes = MODES;
  readonly icons = Object.keys(ICONS)
    .filter(
      (k) =>
        !['arrow', 'chevron', 'whatsapp', 'instagram', 'linkedin', 'facebook', 'youtube'].includes(
          k,
        ),
    )
    .map((k) => ({ id: k, label: k }));
  private slugTouched = false;

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(60)]],
    slug: ['', [Validators.required, Validators.pattern(SLUG), Validators.maxLength(60)]],
    short: ['', [Validators.required, Validators.maxLength(200)]],
    icon: this.fb.nonNullable.control('user'),
    badge: ['', Validators.maxLength(30)],
    featured: [false],
    price: this.fb.nonNullable.control<string | number>('', [
      Validators.required,
      Validators.min(0),
      Validators.max(100000),
    ]),
    minutes: this.fb.nonNullable.control<string | number>(60, [
      Validators.required,
      Validators.min(15),
      Validators.max(240),
    ]),
    modes: this.fb.nonNullable.group(
      { online: [true], in_person: [false] } as Record<SessionMode, [boolean]>,
      { validators: oneMode },
    ),
    points: this.fb.array<FormControl<string>>([]),
    description: ['', Validators.required],
    forWhom: [''],
    closing: ['', Validators.maxLength(200)],
    active: [true],
    order: this.fb.nonNullable.control<string | number>(1, [
      Validators.required,
      Validators.min(1),
    ]),
  });

  ngOnInit(): void {
    const s = this.service;
    if (s) {
      this.slugTouched = true;
      this.form.patchValue({
        ...s,
        modes: { online: s.modes.includes('online'), in_person: s.modes.includes('in_person') },
        description: s.description.join('\n\n'),
        forWhom: s.forWhom.join('\n'),
      });
      s.points.forEach((p) => this.addPoint(p));
    } else {
      const all = this.store.services();
      this.form.patchValue({ order: all.length ? Math.max(...all.map((x) => x.order)) + 1 : 1 });
      ['', '', ''].forEach((p) => this.addPoint(p));
      // fill the web address from the name until it is edited by hand
      this.form.controls.name.valueChanges.subscribe((n) => {
        if (!this.slugTouched) this.form.controls.slug.setValue(slugify(n));
      });
    }
    this.form.markAsPristine();
  }

  onSlugInput(): void {
    this.slugTouched = true;
  }

  get points(): FormArray<FormControl<string>> {
    return this.form.controls.points;
  }

  addPoint(text = ''): void {
    if (this.points.length >= 6) return;
    this.points.push(
      this.fb.nonNullable.control(text, [Validators.required, Validators.maxLength(60)]),
    );
  }

  removePoint(i: number): void {
    this.points.removeAt(i);
  }

  invalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || this.submitted());
  }

  pointInvalid(i: number): boolean {
    const c = this.points.at(i);
    return c.invalid && (c.touched || this.submitted());
  }

  modesInvalid(): boolean {
    return this.form.controls.modes.invalid && this.submitted();
  }

  async save(): Promise<void> {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid || this.points.length === 0) {
      void this.alerts.error(
        'Please check the form',
        'Name, web address, short description, fee, length (15–240 minutes), at least one format, at least one card point and the page description are required.',
      );
      return;
    }
    const v = this.form.getRawValue();
    const others = this.store.services().filter((x) => x.slug !== this.service?.slug);
    if (others.some((x) => x.slug === v.slug)) {
      void this.alerts.error('Web address in use', `Another service already uses "${v.slug}".`);
      return;
    }
    const modes = (Object.keys(v.modes) as SessionMode[]).filter((m) => v.modes[m]);
    if (modes.includes('in_person') && !this.store.settings()?.inPerson.location.trim()) {
      void this.alerts.error(
        'Add the practice location first',
        'In-person sessions need the location set under Practice settings.',
      );
      return;
    }
    const nobody = !this.store
      .therapists()
      .some((t) => t.active && !!this.service && t.services.includes(this.service.slug));
    const minutes = Number(v.minutes);
    const record: Service = {
      slug: v.slug,
      name: v.name.trim(),
      short: v.short.trim(),
      icon: v.icon,
      badge: v.badge.trim(),
      featured: v.featured && v.active,
      price: Number(v.price),
      minutes,
      duration: `${minutes} min`,
      durationIso: `PT${minutes}M`,
      modes,
      points: v.points.map((p) => p.trim()),
      description: paragraphs(v.description),
      forWhom: lines(v.forWhom),
      closing: v.closing.trim(),
      active: v.active,
      order: Number(v.order) || 1,
    };
    const featuredElsewhere = record.featured ? others.find((x) => x.featured) : undefined;
    const notes = [
      featuredElsewhere ? `${featuredElsewhere.name} will no longer be the featured card.` : '',
      this.service && this.service.slug !== record.slug
        ? 'The web address changes; old links to this service stop working.'
        : '',
      nobody && record.active
        ? 'No therapist offers this service yet. Add it to a therapist under Therapists so clients can book it.'
        : '',
    ].filter(Boolean);
    if (
      (this.service || notes.length) &&
      !(await this.alerts.confirm(
        this.service ? 'Save changes to this service?' : 'Add this service?',
        notes.join(' ') || record.name,
        'Yes, save',
        notes.length ? 'warning' : 'question',
      ))
    )
      return;
    if (featuredElsewhere) await this.store.saveService({ ...featuredElsewhere, featured: false });
    await this.store.saveService(record, this.service?.slug);
    this.offcanvas.close(record);
    void this.alerts.success(this.service ? 'Service updated' : 'Service added', record.name);
  }
}
