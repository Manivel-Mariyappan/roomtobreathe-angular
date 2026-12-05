import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DataStore } from '../core/data-store';
import { fmtDate, fmtTime, freeDays, todayIST } from '../core/availability';
import { StoreSettings } from '../data/models';

const DAYS: [string, string][] = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];

@Component({
  selector: 'app-admin-availability',
  imports: [FormsModule],
  template: `
    <div class="admin-head">
      <div><h1>Availability</h1><p class="text-muted-rtb m-0">Set your weekly session times. The booking page shows only open times from this schedule.</p></div>
      <div class="d-flex gap-2 align-items-center">
        @if (saved()) { <span class="small text-success" role="status">Saved</span> }
        <button class="btn btn-light" type="button" (click)="revert()" [disabled]="!dirty()">Discard</button>
        <button class="btn btn-primary" type="button" (click)="save()" [disabled]="!dirty()">Save changes</button>
      </div>
    </div>

    <div class="row g-4">
      <div class="col-xl-8">
        <section class="admin-card">
          <div class="admin-card-head"><h2>Weekly schedule</h2><button class="btn btn-sm btn-light" type="button" (click)="copyMonday()">Copy Monday to Tue–Fri</button></div>
          <p class="small text-muted-rtb">Times are in IST and mark the start of each session. Leave at least the session length between times.</p>
          <ul class="list-unstyled m-0 week-edit">
            @for (d of days; track d[0]) {
              <li>
                <div class="week-day"><strong>{{ d[1] }}</strong><span class="small text-muted-rtb">{{ (draft().availability.weekly[d[0]] || []).length ? (draft().availability.weekly[d[0]] || []).length + ' slots' : 'Closed' }}</span></div>
                <div class="week-slots">
                  @for (t of draft().availability.weekly[d[0]] || []; track t) {
                    <span class="slot-chip">{{ fmtTime(t) }}<button type="button" (click)="removeTime(d[0], t)" [attr.aria-label]="'Remove ' + fmtTime(t) + ' on ' + d[1]">✕</button></span>
                  }
                  <form class="slot-add" (submit)="$event.preventDefault(); addTime(d[0], inp.value); inp.value = ''">
                    <input #inp class="form-control form-control-sm" type="time" step="900" [attr.aria-label]="'Add a time on ' + d[1]">
                    <button class="btn btn-sm btn-outline-primary" type="submit">Add</button>
                  </form>
                </div>
              </li>
            }
          </ul>
        </section>
      </div>

      <div class="col-xl-4 d-grid gap-4 align-content-start">
        <section class="admin-card">
          <h2 class="h5">Booking rules</h2>
          <div class="d-grid gap-3">
            <div><label class="form-label small" for="r-ahead">Show dates up to (days ahead)</label>
              <input class="form-control" id="r-ahead" type="number" min="1" max="120" [ngModel]="draft().availability.daysAhead" (ngModelChange)="rule('daysAhead', $event)"></div>
            <div><label class="form-label small" for="r-notice">Minimum notice (hours)</label>
              <input class="form-control" id="r-notice" type="number" min="0" max="336" [ngModel]="draft().availability.minNoticeHours" (ngModelChange)="rule('minNoticeHours', $event)"></div>
            <div><label class="form-label small" for="r-hold">Hold an unpaid slot for (minutes)</label>
              <input class="form-control" id="r-hold" type="number" min="5" max="1440" [ngModel]="draft().availability.holdMinutes" (ngModelChange)="rule('holdMinutes', $event)"></div>
          </div>
          <p class="small text-muted-rtb mt-3 mb-0">With these settings, clients can choose from <strong>{{ openSlots() }}</strong> open slots.</p>
        </section>

        <section class="admin-card">
          <h2 class="h5">Days off and holidays</h2>
          <form class="row g-2 mb-3" (submit)="$event.preventDefault(); addBlock(bd.value, br.value); bd.value = ''; br.value = ''">
            <div class="col-6"><label class="form-label small" for="b-date">Date</label><input #bd class="form-control" id="b-date" type="date" [min]="today" required></div>
            <div class="col-6"><label class="form-label small" for="b-reason">Reason</label><input #br class="form-control" id="b-reason" placeholder="e.g. Leave"></div>
            <div class="col-12"><button class="btn btn-sm btn-outline-primary" type="submit">Block date</button></div>
          </form>
          @if (!upcomingBlocks().length) { <p class="small text-muted-rtb m-0">No upcoming days off.</p> }
          <ul class="list-unstyled m-0 block-list">
            @for (b of upcomingBlocks(); track b.date) {
              <li><span><strong>{{ fmtDate(b.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) }}</strong>@if (b.reason) { · {{ b.reason }} }</span>
                <button class="btn btn-sm btn-link text-danger" type="button" (click)="removeBlock(b.date)" [attr.aria-label]="'Unblock ' + b.date">Remove</button></li>
            }
          </ul>
          @if (blockWarning()) { <p class="small text-danger mt-2 mb-0" role="alert">{{ blockWarning() }}</p> }
        </section>
      </div>
    </div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminAvailability {
  private readonly store = inject(DataStore);
  protected readonly days = DAYS;
  protected readonly fmtTime = fmtTime;
  protected readonly fmtDate = fmtDate;
  protected readonly today = todayIST();
  protected readonly draft = signal<StoreSettings>(structuredClone(this.store.settings()!));
  protected readonly saved = signal(false);
  protected readonly blockWarning = signal('');
  protected readonly dirty = computed(() => JSON.stringify(this.draft()) !== JSON.stringify(this.store.settings()));
  protected readonly openSlots = computed(() => freeDays(this.draft(), this.store.bookings()).reduce((n, d) => n + d.slots.length, 0));
  protected readonly upcomingBlocks = computed(() => this.draft().blocked.filter((b) => b.date >= this.today).sort((a, b) => a.date.localeCompare(b.date)));

  private edit(fn: (s: StoreSettings) => void) {
    const s = structuredClone(this.draft()); fn(s); this.draft.set(s); this.saved.set(false);
  }

  protected addTime(day: string, t: string) {
    if (!/^\d{2}:\d{2}$/.test(t)) return;
    this.edit((s) => { const list = new Set(s.availability.weekly[day] ?? []); list.add(t); s.availability.weekly[day] = [...list].sort(); });
  }
  protected removeTime(day: string, t: string) { this.edit((s) => { s.availability.weekly[day] = (s.availability.weekly[day] ?? []).filter((x) => x !== t); }); }
  protected copyMonday() { this.edit((s) => { for (const d of ['tue', 'wed', 'thu', 'fri']) s.availability.weekly[d] = [...(s.availability.weekly['mon'] ?? [])]; }); }
  protected rule(k: 'daysAhead' | 'minNoticeHours' | 'holdMinutes', v: number) {
    const n = Math.max(0, Math.round(Number(v) || 0));
    this.edit((s) => { s.availability[k] = n; });
  }
  protected addBlock(date: string, reason: string) {
    if (!date) return;
    const clash = this.store.bookings().filter((b) => b.date === date && (b.status === 'confirmed' || b.status === 'pending_payment'));
    this.blockWarning.set(clash.length ? `Note: ${clash.length} existing booking(s) on this date are not changed. Reschedule them from Bookings.` : '');
    this.edit((s) => { s.blocked = [...s.blocked.filter((b) => b.date !== date), { date, reason: reason.trim() }]; });
  }
  protected removeBlock(date: string) { this.edit((s) => { s.blocked = s.blocked.filter((b) => b.date !== date); }); }
  protected revert() { this.draft.set(structuredClone(this.store.settings()!)); this.blockWarning.set(''); }
  protected async save() { await this.store.saveSettings(this.draft()); this.saved.set(true); }
}
