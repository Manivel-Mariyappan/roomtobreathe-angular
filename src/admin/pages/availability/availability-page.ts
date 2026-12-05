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
import { NgbDateStruct, NgbInputDatepicker } from '@ng-bootstrap/ng-bootstrap';
import { NgSelectComponent } from '@ng-select/ng-select';
import { DataStore } from '../../../app/core/data-store';
import { fmtTime, freeDays, todayIST } from '../../../app/core/availability';
import { StoreSettings } from '../../../app/data/models';
import { AdminAlerts } from '../../core/alerts.service';
import { fromStruct, toStruct } from '../../core/ngb-dates';
import { NumbersOnlyDirective } from '../../core/numbers-only.directive';
import { AdminCard } from '../../shared/admin-card';
import { UiOnlyNote } from '../../shared/ui-only-note';

const DAYS = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
] as const;
// start times every 15 minutes, 06:00 to 22:00
const TIMES = Array.from({ length: 65 }, (_, i) => {
  const m = 6 * 60 + i * 15;
  const id = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  return { id, label: fmtTime(id) };
});

@Component({
  selector: 'app-availability-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    NgSelectComponent,
    NgbInputDatepicker,
    NumbersOnlyDirective,
    AdminCard,
    UiOnlyNote,
  ],
  templateUrl: './availability-page.html',
})
export class AvailabilityPage implements OnInit {
  private readonly store = inject(DataStore);
  private readonly fb = inject(FormBuilder);
  private readonly alerts = inject(AdminAlerts);

  readonly days = DAYS;
  readonly times = TIMES;
  readonly submitted = signal(false);
  readonly minDate = toStruct(todayIST())!;

  readonly form = this.fb.nonNullable.group({
    weekly: this.fb.record(
      Object.fromEntries(DAYS.map((d) => [d.key, this.fb.nonNullable.control<string[]>([])])),
    ),
    daysAhead: this.fb.nonNullable.control<string | number>(21, [
      Validators.required,
      Validators.min(1),
      Validators.max(120),
    ]),
    minNoticeHours: this.fb.nonNullable.control<string | number>(24, [
      Validators.required,
      Validators.min(0),
      Validators.max(336),
    ]),
    holdMinutes: this.fb.nonNullable.control<string | number>(15, [
      Validators.required,
      Validators.min(5),
      Validators.max(1440),
    ]),
    blocked: this.fb.array<ReturnType<AvailabilityPage['blockGroup']>>([]),
  });

  private readonly value = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });

  // live count of what clients would see with the values on screen
  readonly openSlots = computed(() => {
    this.value();
    const s = this.store.settings();
    if (!s) return 0;
    return freeDays(this.toSettings(s), this.store.bookings()).reduce(
      (n, d) => n + d.slots.length,
      0,
    );
  });
  readonly weeklyCount = computed(() =>
    Object.values(this.value().weekly ?? {}).reduce(
      (n, list) => n + ((list as string[]) ?? []).length,
      0,
    ),
  );

  private blockGroup(date: NgbDateStruct | null = null, reason = '') {
    return this.fb.group({
      date: this.fb.control<NgbDateStruct | null>(date, Validators.required),
      reason: this.fb.nonNullable.control(reason),
    });
  }

  ngOnInit(): void {
    const s = this.store.settings();
    if (!s) return;
    const a = s.availability;
    this.form.patchValue({
      weekly: Object.fromEntries(DAYS.map((d) => [d.key, [...(a.weekly[d.key] ?? [])]])),
      daysAhead: a.daysAhead,
      minNoticeHours: a.minNoticeHours,
      holdMinutes: a.holdMinutes,
    });
    s.blocked
      .filter((b) => b.date >= todayIST())
      .sort((x, y) => x.date.localeCompare(y.date))
      .forEach((b) => this.form.controls.blocked.push(this.blockGroup(toStruct(b.date), b.reason)));
    this.form.markAsPristine();
  }

  weeklyControl(key: string) {
    return this.form.controls.weekly.get(key)!;
  }

  slotsOn(key: string): number {
    return ((this.value().weekly?.[key] as string[] | undefined) ?? []).length;
  }

  async copyMonday(): Promise<void> {
    if (
      !(await this.alerts.confirm(
        'Copy Monday to Tuesday–Friday?',
        'The current Tuesday to Friday times are replaced.',
        'Yes, copy',
      ))
    )
      return;
    const mon = this.weeklyControl('mon').value as string[];
    for (const k of ['tue', 'wed', 'thu', 'fri']) this.weeklyControl(k).setValue([...mon]);
    this.form.markAsDirty();
  }

  addBlock(): void {
    this.form.controls.blocked.push(this.blockGroup());
    this.form.markAsDirty();
  }

  async removeBlock(i: number): Promise<void> {
    const g = this.form.controls.blocked.at(i);
    const d = g.controls.date.value;
    if (
      d &&
      !(await this.alerts.confirmDelete(
        'Remove this day off?',
        `${fromStruct(d)}${g.controls.reason.value ? ' · ' + g.controls.reason.value : ''}`,
      ))
    )
      return;
    this.form.controls.blocked.removeAt(i);
    this.form.markAsDirty();
  }

  invalid(name: 'daysAhead' | 'minNoticeHours' | 'holdMinutes'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || this.submitted());
  }

  private toSettings(cur: StoreSettings): StoreSettings {
    const v = this.form.getRawValue();
    const weekly = Object.fromEntries(
      DAYS.map((d) => [d.key, [...((v.weekly[d.key] as string[]) ?? [])].sort()]),
    );
    const past = cur.blocked.filter((b) => b.date < todayIST());
    const upcoming = v.blocked
      .filter((b) => b.date)
      .map((b) => ({ date: fromStruct(b.date), reason: b.reason.trim() }));
    const blocked = [...past, ...upcoming]
      .filter((b, i, all) => all.findIndex((x) => x.date === b.date) === i)
      .sort((x, y) => x.date.localeCompare(y.date));
    return {
      ...cur,
      availability: {
        weekly,
        daysAhead: Number(v.daysAhead) || 1,
        minNoticeHours: Number(v.minNoticeHours) || 0,
        holdMinutes: Number(v.holdMinutes) || 15,
      },
      blocked,
    };
  }

  async save(): Promise<void> {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      void this.alerts.error(
        'Please check the form',
        'Show dates 1–120 days ahead, minimum notice 0–336 hours, hold time 5–1440 minutes. Each day off needs a date.',
      );
      return;
    }
    const cur = this.store.settings()!;
    const next = this.toSettings(cur);
    const clashes = this.store
      .bookings()
      .filter(
        (b) =>
          (b.status === 'confirmed' || b.status === 'pending_payment') &&
          next.blocked.some((x) => x.date === b.date),
      ).length;
    const text = clashes
      ? `${clashes} existing booking(s) fall on a day off. They are not changed; reschedule them from Bookings.`
      : 'The booking page uses the new times straight away.';
    if (
      !(await this.alerts.confirm(
        'Save availability?',
        text,
        'Yes, save',
        clashes ? 'warning' : 'question',
      ))
    )
      return;
    await this.store.saveSettings(next);
    this.form.markAsPristine();
    void this.alerts.success('Availability saved', `${this.openSlots()} open slots for clients`);
  }
}
