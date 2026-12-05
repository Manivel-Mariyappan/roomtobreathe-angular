import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DataStore } from '../core/data-store';
import { addDays, fmtDate, fmtTime, freeDays, todayIST } from '../core/availability';
import { SERVICES } from '../data/content';
import { Icon } from '../shared/icon';
import { inr } from '../shared/util';
import { BOOKING_STATUS, serviceName } from './admin-ui';

const ACTIVE = new Set(['confirmed', 'pending_payment', 'completed', 'no_show']);

@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink, Icon],
  template: `
    <div class="admin-head">
      <div><h1>{{ greeting() }}</h1><p class="text-muted-rtb m-0">{{ todayLabel }}</p></div>
      <a class="btn btn-primary" routerLink="/admin/bookings" [queryParams]="{ new: 1 }"><app-icon name="calendar" /> New booking</a>
    </div>

    <section aria-label="Key figures" class="row g-3 mb-4">
      @for (k of kpis(); track k.label) {
        <div class="col-6 col-xl-3">
          <a class="kpi" [routerLink]="k.link" [queryParams]="k.query">
            <span class="kpi-label">{{ k.label }}</span>
            <span class="kpi-value">{{ k.value }}</span>
            <span class="kpi-sub">{{ k.sub }}</span>
          </a>
        </div>
      }
    </section>

    <div class="row g-4">
      <div class="col-xl-7">
        <section class="admin-card h-100">
          <div class="admin-card-head"><h2>Coming up</h2><a routerLink="/admin/bookings" class="small">All bookings →</a></div>
          @if (!upcoming().length) { <p class="text-muted-rtb m-0">No upcoming sessions.</p> }
          <ul class="list-unstyled m-0 upcoming">
            @for (b of upcoming(); track b.id) {
              <li>
                <div class="up-when"><strong>{{ day(b.date) }}</strong><span>{{ time(b.time) }}</span></div>
                <div class="up-who"><a [routerLink]="'/admin/bookings'" [queryParams]="{ id: b.id }">{{ b.name }}</a><span>{{ svc(b.service) }} · {{ b.minutes }} min</span></div>
                <span class="st-badge {{ st[b.status].cls }}"><app-icon [name]="st[b.status].icon" />{{ st[b.status].label }}</span>
                @if (b.meetingLink && b.date === today) { <a class="btn btn-sm btn-outline-primary" [href]="b.meetingLink" target="_blank" rel="noopener">Join</a> }
              </li>
            }
          </ul>
        </section>
      </div>
      <div class="col-xl-5">
        <section class="admin-card h-100">
          <div class="admin-card-head"><h2>New enquiries</h2><a routerLink="/admin/enquiries" class="small">All enquiries →</a></div>
          @if (!enquiries().length) { <p class="text-muted-rtb m-0">You're all caught up.</p> }
          <ul class="list-unstyled m-0 enq-mini">
            @for (e of enquiries(); track e.id) {
              <li><a routerLink="/admin/enquiries" [queryParams]="{ id: e.id }"><strong>{{ e.name }}</strong><span>{{ e.subject }}</span></a><small>{{ ago(e.createdAt) }}</small></li>
            }
          </ul>
        </section>
      </div>

      <div class="col-xl-7">
        <section class="admin-card">
          <div class="admin-card-head"><h2>Sessions per week</h2><span class="small text-muted-rtb">Last 9 weeks, excluding cancellations</span></div>
          <div class="vbars" role="img" [attr.aria-label]="weeklyAria()">
            @for (w of weekly(); track w.start; let last = $last) {
              <div class="vbar" tabindex="0" [attr.data-tip]="w.tip">
                <span class="vbar-val">{{ last || w.count === maxWeek() ? w.count : '' }}</span>
                <span class="vbar-fill" [style.height.%]="maxWeek() ? (w.count / maxWeek()) * 100 : 0"></span>
                <span class="vbar-label">{{ w.label }}</span>
              </div>
            }
          </div>
          <details class="mt-3"><summary class="small">View as table</summary>
            <table class="table table-sm small mt-2"><thead><tr><th scope="col">Week of</th><th scope="col" class="text-end">Sessions</th><th scope="col" class="text-end">Paid revenue</th></tr></thead>
              <tbody>@for (w of weekly(); track w.start) { <tr><td>{{ w.label }}</td><td class="text-end">{{ w.count }}</td><td class="text-end">{{ inr(w.revenue) }}</td></tr> }</tbody></table>
          </details>
        </section>
      </div>
      <div class="col-xl-5">
        <section class="admin-card">
          <div class="admin-card-head"><h2>By service</h2><span class="small text-muted-rtb">Last 90 days and upcoming</span></div>
          <ul class="hbars list-unstyled m-0">
            @for (s of byService(); track s.slug) {
              <li tabindex="0" [attr.data-tip]="s.count + ' sessions · ' + inr(s.revenue) + ' paid'">
                <div class="hbar-top"><span>{{ s.name }}</span><strong>{{ s.count }}</strong></div>
                <div class="hbar-track"><span class="hbar-fill" [style.width.%]="maxService() ? (s.count / maxService()) * 100 : 0"></span></div>
                <span class="small text-muted-rtb">{{ inr(s.revenue) }} paid</span>
              </li>
            }
          </ul>
        </section>
      </div>
    </div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDashboard {
  private readonly store = inject(DataStore);
  protected readonly st = BOOKING_STATUS;
  protected readonly inr = inr;
  protected readonly svc = serviceName;
  protected readonly today = todayIST();
  protected readonly todayLabel = fmtDate(this.today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  protected readonly time = fmtTime;
  protected day(iso: string) { return iso === this.today ? 'Today' : iso === addDays(this.today, 1) ? 'Tomorrow' : fmtDate(iso); }

  protected readonly greeting = computed(() => {
    const h = new Date(Date.now() + 330 * 60000).getUTCHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  });

  private readonly bookings = this.store.bookings;
  protected readonly upcoming = computed(() =>
    this.bookings().filter((b) => b.date >= this.today && (b.status === 'confirmed' || b.status === 'pending_payment')).slice(0, 7));
  protected readonly enquiries = computed(() => this.store.enquiries().filter((e) => e.status === 'new').slice(0, 5));

  protected readonly kpis = computed(() => {
    const b = this.bookings();
    const end7 = addDays(this.today, 6);
    const month = this.today.slice(0, 7);
    const next7 = b.filter((x) => x.date >= this.today && x.date <= end7 && (x.status === 'confirmed' || x.status === 'pending_payment'));
    const s = this.store.settings();
    const free7 = s ? freeDays({ ...s, availability: { ...s.availability, daysAhead: 7, minNoticeHours: 0 } }, b).reduce((n, d) => n + d.slots.length, 0) : 0;
    const revenue = b.filter((x) => x.date.startsWith(month) && x.payment.status === 'paid').reduce((n, x) => n + x.amount, 0);
    const awaiting = b.filter((x) => x.status === 'pending_payment');
    const newEnq = this.store.enquiries().filter((e) => e.status === 'new').length;
    return [
      { label: 'Next 7 days', value: String(next7.length), sub: `${free7} open slots left`, link: '/admin/bookings', query: { view: 'upcoming' } },
      { label: `Revenue, ${fmtDate(this.today, { month: 'long' })}`, value: inr(revenue), sub: 'Paid sessions this month', link: '/admin/bookings', query: { view: 'all' } },
      { label: 'Awaiting payment', value: String(awaiting.length), sub: `${inr(awaiting.reduce((n, x) => n + x.amount, 0))} outstanding`, link: '/admin/bookings', query: { status: 'pending_payment' } },
      { label: 'New enquiries', value: String(newEnq), sub: newEnq ? 'Waiting for a reply' : 'All caught up', link: '/admin/enquiries', query: {} },
    ];
  });

  protected readonly weekly = computed(() => {
    const d = new Date(this.today + 'T00:00:00Z');
    const monday = addDays(this.today, -((d.getUTCDay() + 6) % 7));
    return Array.from({ length: 9 }, (_, i) => {
      const start = addDays(monday, (i - 8) * 7), end = addDays(start, 6);
      const rows = this.bookings().filter((b) => b.date >= start && b.date <= end && ACTIVE.has(b.status));
      const revenue = rows.filter((b) => b.payment.status === 'paid').reduce((n, b) => n + b.amount, 0);
      const label = fmtDate(start, { day: 'numeric', month: 'short' });
      return { start, label, count: rows.length, revenue, tip: `Week of ${label}: ${rows.length} sessions, ${inr(revenue)} paid` };
    });
  });
  protected readonly maxWeek = computed(() => Math.max(0, ...this.weekly().map((w) => w.count)));
  protected readonly weeklyAria = computed(() => 'Sessions per week: ' + this.weekly().map((w) => `${w.label} ${w.count}`).join(', '));

  protected readonly byService = computed(() => {
    const from = addDays(this.today, -90);
    return SERVICES.map((s) => {
      const rows = this.bookings().filter((b) => b.service === s.slug && b.date >= from && ACTIVE.has(b.status));
      return { slug: s.slug, name: s.name, count: rows.length, revenue: rows.filter((b) => b.payment.status === 'paid').reduce((n, b) => n + b.amount, 0) };
    }).sort((a, b) => b.count - a.count);
  });
  protected readonly maxService = computed(() => Math.max(0, ...this.byService().map((s) => s.count)));

  protected ago(iso: string) {
    const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
    if (m < 60) return `${Math.max(m, 1)} min ago`;
    if (m < 1440) return `${Math.round(m / 60)} h ago`;
    return `${Math.round(m / 1440)} d ago`;
  }
}
