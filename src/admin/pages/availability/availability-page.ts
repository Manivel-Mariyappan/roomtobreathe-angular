import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgbDateStruct, NgbInputDatepicker } from '@ng-bootstrap/ng-bootstrap';
import { NgOptionTemplateDirective, NgSelectComponent } from '@ng-select/ng-select';
import { DataStore } from '../../../app/core/data-store';
import { fmtTime, therapistDays, todayIST } from '../../../app/core/availability';
import { BlockedDate, StoreSettings, Therapist } from '../../../app/data/models';
import { Access } from '../../core/access';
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
    NgOptionTemplateDirective,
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
  readonly access = inject(Access);
  readonly therapists = this.access.therapists;
  // ?therapist= when coming from a newly added therapist
  readonly therapistParam = input<string>(undefined, { alias: 'therapist' });
  // whose weekly hours are on screen
  readonly who = new FormControl('', { nonNullable: true });
  readonly therapistId = signal('');
  readonly therapist = computed(() => this.therapists().find((t) => t.id === this.therapistId()));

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
    bufferMinutes: this.fb.nonNullable.control<string | number>(15, [
      Validators.required,
      Validators.min(0),
      Validators.max(120),
    ]),
    holdMinutes: this.fb.nonNullable.control<string | number>(15, [
      Validators.required,
      Validators.min(5),
      Validators.max(1440),
    ]),
    blocked: this.fb.array<ReturnType<AvailabilityPage['blockGroup']>>([]),
    daysOff: this.fb.array<ReturnType<AvailabilityPage['blockGroup']>>([]),
  });

  private readonly value = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });

  // live count of what clients would see with the values on screen
  readonly openSlots = computed(() => {
    this.value();
    const s = this.store.settings();
    const t = this.therapist();
    if (!s || !t) return 0;
    let n = 0;
    therapistDays(this.toSettings(s), this.toTherapist(t), this.store.bookings()).forEach(
      (slots) => (n += slots.length),
    );
    return n;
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
      daysAhead: a.daysAhead,
      minNoticeHours: a.minNoticeHours,
      holdMinutes: a.holdMinutes,
      bufferMinutes: a.bufferMinutes ?? 15,
    });
    this.fillDates(this.form.controls.blocked, s.blocked);
    const first =
      this.therapists().find((t) => t.id === this.therapistParam()) ??
      this.therapists().find((t) => t.active) ??
      this.therapists()[0];
    if (first) this.showTherapist(first.id);
    this.form.markAsPristine();
  }

  private fillDates(arr: typeof this.form.controls.blocked, list: BlockedDate[]) {
    arr.clear();
    [...list]
      .filter((b) => b.date >= todayIST())
      .sort((x, y) => x.date.localeCompare(y.date))
      .forEach((b) => arr.push(this.blockGroup(toStruct(b.date), b.reason)));
  }

  private showTherapist(id: string) {
    const t = this.therapists().find((x) => x.id === id);
    if (!t) return;
    this.therapistId.set(id);
    this.who.setValue(id, { emitEvent: false });
    this.form.controls.weekly.patchValue(
      Object.fromEntries(DAYS.map((d) => [d.key, [...(t.weekly[d.key] ?? [])]])),
    );
    this.fillDates(this.form.controls.daysOff, t.daysOff ?? []);
  }

  // switching therapist: don't lose unsaved edits without asking
  async switchTherapist(id: string | null): Promise<void> {
    if (!id || id === this.therapistId()) return;
    if (
      this.form.dirty &&
      !(await this.alerts.confirm(
        'Discard unsaved changes?',
        `Your changes for ${this.therapist()?.name} have not been saved.`,
        'Discard',
        'warning',
      ))
    ) {
      this.who.setValue(this.therapistId(), { emitEvent: false });
      return;
    }
    this.showTherapist(id);
    this.resetRules();
    this.form.markAsPristine();
    this.submitted.set(false);
  }

  // reset the shared rules to what is saved, so a discard is a full discard
  private resetRules() {
    const s = this.store.settings();
    if (!s) return;
    this.form.patchValue({
      daysAhead: s.availability.daysAhead,
      minNoticeHours: s.availability.minNoticeHours,
      holdMinutes: s.availability.holdMinutes,
      bufferMinutes: s.availability.bufferMinutes ?? 15,
    });
    this.fillDates(this.form.controls.blocked, s.blocked);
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

  addBlock(list: 'blocked' | 'daysOff' = 'blocked'): void {
    this.form.controls[list].push(this.blockGroup());
    this.form.markAsDirty();
  }

  async removeBlock(i: number, list: 'blocked' | 'daysOff' = 'blocked'): Promise<void> {
    const g = this.form.controls[list].at(i);
    const d = g.controls.date.value;
    if (
      d &&
      !(await this.alerts.confirmDelete(
        'Remove this day off?',
        `${fromStruct(d)}${g.controls.reason.value ? ' · ' + g.controls.reason.value : ''}`,
      ))
    )
      return;
    this.form.controls[list].removeAt(i);
    this.form.markAsDirty();
  }

  invalid(name: 'daysAhead' | 'minNoticeHours' | 'holdMinutes' | 'bufferMinutes'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || this.submitted());
  }

  // past dates are kept as they were; the form only shows upcoming ones
  private mergeDates(
    saved: BlockedDate[],
    rows: { date: NgbDateStruct | null; reason: string }[],
  ): BlockedDate[] {
    const past = saved.filter((b) => b.date < todayIST());
    const upcoming = rows
      .filter((b) => b.date)
      .map((b) => ({ date: fromStruct(b.date), reason: b.reason.trim() }));
    return [...past, ...upcoming]
      .filter((b, i, all) => all.findIndex((x) => x.date === b.date) === i)
      .sort((x, y) => x.date.localeCompare(y.date));
  }

  private toTherapist(cur: Therapist): Therapist {
    const v = this.form.getRawValue();
    return {
      ...cur,
      weekly: Object.fromEntries(
        DAYS.map((d) => [d.key, [...((v.weekly[d.key] as string[]) ?? [])].sort()]),
      ),
      daysOff: this.mergeDates(cur.daysOff ?? [], v.daysOff),
    };
  }

  private toSettings(cur: StoreSettings): StoreSettings {
    const v = this.form.getRawValue();
    return {
      ...cur,
      availability: {
        daysAhead: Number(v.daysAhead) || 1,
        minNoticeHours: Number(v.minNoticeHours) || 0,
        holdMinutes: Number(v.holdMinutes) || 15,
        bufferMinutes: Number(v.bufferMinutes) || 0,
      },
      blocked: this.mergeDates(cur.blocked, v.blocked),
    };
  }

  async save(): Promise<void> {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      void this.alerts.error(
        'Please check the form',
        'Show dates 1–120 days ahead, minimum notice 0–336 hours, gap between sessions 0–120 minutes, hold time 5–1440 minutes. Each day off needs a date.',
      );
      return;
    }
    const cur = this.store.settings()!;
    const next = this.toSettings(cur);
    const t = this.therapist();
    const nextT = t ? this.toTherapist(t) : undefined;
    const clashes = this.store
      .bookings()
      .filter(
        (b) =>
          (b.status === 'confirmed' || b.status === 'pending_payment') &&
          (next.blocked.some((x) => x.date === b.date) ||
            (b.therapistId === nextT?.id && nextT.daysOff.some((x) => x.date === b.date))),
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
    // therapists only change their own hours; the practice rules stay as they were
    if (this.access.managesSchedule()) await this.store.saveSettings(next);
    if (nextT) await this.store.saveTherapist(nextT);
    this.form.markAsPristine();
    void this.alerts.success(
      'Availability saved',
      nextT ? `${this.openSlots()} open slots with ${nextT.name}` : 'Booking rules updated',
    );
  }
}
