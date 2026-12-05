import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DataStore } from '../../../app/core/data-store';
import { addDays, todayIST } from '../../../app/core/availability';
import { BookingRecord, ClientPackage } from '../../../app/data/models';
import { downloadCsv } from '../../core/csv';
import { BOOKING_STATUS, PAYMENT_METHODS, formatInr } from '../../core/labels';
import { Lookups } from '../../core/lookups';
import { BarChart, BarDatum } from '../../shared/bar-chart';
import { UiOnlyNote } from '../../shared/ui-only-note';

type Period = 'month' | 'last_month' | 'quarter' | 'fy' | 'all';
interface Range {
  from: string;
  to: string; // inclusive
  label: string;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthStart = (iso: string) => iso.slice(0, 8) + '01';
const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

// Money and activity for the owner, plus the files the accountant asks for.
@Component({
  selector: 'app-reports-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BarChart, UiOnlyNote],
  template: `
    <admin-ui-only-note api="/api/reports" />
    <div class="d-flex flex-wrap align-items-center gap-2 mb-3">
      <div class="btn-group btn-group-sm" role="group" aria-label="Period">
        @for (p of periods; track p.id) {
          <button
            type="button"
            class="btn"
            [class.btn-dark]="period() === p.id"
            [class.btn-outline-secondary]="period() !== p.id"
            (click)="period.set(p.id)"
          >
            {{ p.label }}
          </button>
        }
      </div>
      <span class="small text-body-secondary">{{ range().label }}</span>
      <div class="ms-auto d-flex flex-wrap gap-2">
        <button type="button" class="btn btn-sm btn-primary" (click)="exportLedger()">
          Accountant export (CSV)
        </button>
        <button type="button" class="btn btn-sm btn-outline-primary" (click)="exportPayouts()">
          Payouts (CSV)
        </button>
      </div>
    </div>

    <div class="row g-3 mb-3">
      @for (k of kpis(); track k.label) {
        <div class="col-6 col-lg-3">
          <div class="card border-0 shadow-sm h-100">
            <div class="card-body">
              <div class="small text-body-secondary">{{ k.label }}</div>
              <div class="fs-4 fw-semibold" [class.text-success]="k.good">{{ k.value }}</div>
              <div class="small text-body-secondary">{{ k.sub }}</div>
            </div>
          </div>
        </div>
      }
    </div>

    <div class="card border-0 shadow-sm mb-3">
      <div class="card-body">
        <h2 class="h6 mb-1">Money received per month</h2>
        <p class="small text-body-secondary">Session fees and package sales, last 12 months</p>
        <admin-bar-chart [data]="monthly()" [height]="220" />
      </div>
    </div>

    <div class="row g-3 mb-3">
      <div class="col-xl-7">
        <div class="card border-0 shadow-sm h-100">
          <div class="card-body">
            <h2 class="h6 mb-1">Therapists and payouts</h2>
            <p class="small text-body-secondary">
              Sessions held in the period. Package sessions count at the package's price per
              session. Payout shares are set on each therapist.
            </p>
            <div class="table-responsive">
              <table class="table table-sm align-middle mb-0">
                <thead>
                  <tr>
                    <th>Therapist</th>
                    <th class="text-end">Held</th>
                    <th class="text-end">No-shows</th>
                    <th class="text-end">Session value</th>
                    <th class="text-end">Share</th>
                    <th class="text-end">Payout</th>
                  </tr>
                </thead>
                <tbody>
                  @for (t of therapists(); track t.id) {
                    <tr>
                      <td>{{ t.name }}</td>
                      <td class="text-end">{{ t.held }}</td>
                      <td class="text-end">{{ t.noShows }}</td>
                      <td class="text-end">{{ inr(t.value) }}</td>
                      <td class="text-end">{{ t.share }}%</td>
                      <td class="text-end fw-semibold">{{ t.share ? inr(t.payout) : '-' }}</td>
                    </tr>
                  }
                </tbody>
                <tfoot>
                  <tr class="fw-semibold">
                    <td>Total</td>
                    <td class="text-end">{{ totals().held }}</td>
                    <td class="text-end">{{ totals().noShows }}</td>
                    <td class="text-end">{{ inr(totals().value) }}</td>
                    <td></td>
                    <td class="text-end">{{ inr(totals().payout) }}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      </div>
      <div class="col-xl-5">
        <div class="card border-0 shadow-sm h-100">
          <div class="card-body">
            <h2 class="h6 mb-1">By service</h2>
            <p class="small text-body-secondary">Sessions held and fees received</p>
            <div class="table-responsive">
              <table class="table table-sm align-middle mb-0">
                <thead>
                  <tr>
                    <th>Service</th>
                    <th class="text-end">Held</th>
                    <th class="text-end">Received</th>
                    <th class="text-end">Average</th>
                  </tr>
                </thead>
                <tbody>
                  @for (s of services(); track s.slug) {
                    <tr>
                      <td>{{ s.name }}</td>
                      <td class="text-end">{{ s.held }}</td>
                      <td class="text-end">{{ inr(s.received) }}</td>
                      <td class="text-end">
                        {{ s.paidCount ? inr(s.received / s.paidCount) : '-' }}
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <h3 class="h6 mt-4 mb-2">Online and in person</h3>
            <admin-bar-chart orientation="bar" [data]="formats()" />
          </div>
        </div>
      </div>
    </div>

    <div class="card border-0 shadow-sm">
      <div class="card-body">
        <div class="d-flex flex-wrap align-items-baseline gap-2 mb-1">
          <h2 class="h6 mb-0">Website visits</h2>
          <span class="badge rounded-pill text-bg-light">only visitors who accepted cookies</span>
        </div>
        <p class="small text-body-secondary">{{ range().label }}</p>
        <div class="row g-3 mb-3">
          @for (k of webKpis(); track k.label) {
            <div class="col-6 col-lg">
              <div class="border rounded-3 p-3 h-100">
                <div class="small text-body-secondary">{{ k.label }}</div>
                <div class="fs-5 fw-semibold">{{ k.value }}</div>
                <div class="small text-body-secondary">{{ k.sub }}</div>
              </div>
            </div>
          }
        </div>
        <div class="row g-4">
          <div class="col-lg-6">
            <h3 class="h6">Visitors per week</h3>
            <admin-bar-chart [data]="weeklyVisitors()" [height]="180" />
          </div>
          <div class="col-lg-6">
            <h3 class="h6">Where visitors came from</h3>
            <admin-bar-chart orientation="bar" [data]="sources()" />
          </div>
          <div class="col-12">
            <h3 class="h6">Most visited pages</h3>
            <div class="table-responsive">
              <table class="table table-sm mb-0">
                <thead>
                  <tr>
                    <th>Page</th>
                    <th class="text-end">Views</th>
                    <th class="text-end">Share</th>
                  </tr>
                </thead>
                <tbody>
                  @for (p of pages(); track p.page) {
                    <tr>
                      <td>
                        <code>{{ p.page }}</code>
                      </td>
                      <td class="text-end">{{ p.views.toLocaleString('en-IN') }}</td>
                      <td class="text-end">{{ p.share }}%</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class ReportsPage {
  private readonly store = inject(DataStore);
  private readonly names = inject(Lookups);

  readonly inr = formatInr;
  readonly periods: { id: Period; label: string }[] = [
    { id: 'month', label: 'This month' },
    { id: 'last_month', label: 'Last month' },
    { id: 'quarter', label: 'Last 3 months' },
    { id: 'fy', label: 'This financial year' },
    { id: 'all', label: 'All time' },
  ];
  readonly period = signal<Period>('month');

  readonly range = computed<Range>(() => {
    const today = todayIST();
    const fmt = (iso: string) =>
      new Date(iso + 'T00:00:00Z').toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      });
    const make = (from: string, to: string) => ({ from, to, label: `${fmt(from)} to ${fmt(to)}` });
    switch (this.period()) {
      case 'month':
        return make(monthStart(today), today);
      case 'last_month': {
        const end = addDays(monthStart(today), -1);
        return make(monthStart(end), end);
      }
      case 'quarter':
        return make(addDays(today, -90), today);
      case 'fy': {
        // Indian financial year: 1 April to 31 March
        const [y, m] = today.split('-').map(Number);
        const start = m >= 4 ? y : y - 1;
        return make(`${start}-04-01`, today);
      }
      default:
        return { from: '0000-01-01', to: '9999-12-31', label: 'Everything recorded' };
    }
  });

  private readonly inRange = (iso: string) => {
    const r = this.range();
    const d = iso.slice(0, 10);
    return d >= r.from && d <= r.to;
  };

  readonly bookings = computed(() => this.store.bookings().filter((b) => this.inRange(b.date)));
  // money actually received for sessions (package sessions were paid when the package was bought)
  private readonly received = (b: BookingRecord) =>
    b.payment.status === 'paid' && b.payment.method !== 'package' ? b.amount : 0;
  readonly packageSales = computed(() =>
    this.store
      .clientPackages()
      .filter((p) => p.payment.status === 'paid' && this.inRange(p.payment.paidAt || p.boughtAt)),
  );

  readonly kpis = computed(() => {
    const list = this.bookings();
    const fees = list.reduce((n, b) => n + this.received(b), 0);
    const packages = this.packageSales().reduce((n, p) => n + p.amount, 0);
    const held = list.filter((b) => b.status === 'completed').length;
    const paidHeld = list.filter((b) => b.status === 'completed' && this.received(b) > 0);
    const averageFee = paidHeld.reduce((n, b) => n + b.amount, 0) / (paidHeld.length || 1);
    const noShows = list.filter((b) => b.status === 'no_show').length;
    const cancelled = list.filter((b) => b.status === 'cancelled').length;
    const discounts = list
      .filter((b) => b.discount && b.status !== 'cancelled')
      .reduce((n, b) => n + (b.discount?.amount ?? 0), 0);
    const outstanding = list
      .filter((b) => b.payment.status === 'unpaid' && b.status !== 'cancelled')
      .reduce((n, b) => n + b.amount, 0);
    return [
      {
        label: 'Money received',
        value: formatInr(fees + packages),
        sub: `${formatInr(fees)} sessions · ${formatInr(packages)} packages`,
        good: true,
      },
      {
        label: 'Sessions held',
        value: String(held),
        sub: `${list.filter((b) => b.status === 'confirmed').length} still to come`,
      },
      {
        label: 'No-show rate',
        value: `${pct(noShows, held + noShows)}%`,
        sub: `${noShows} no-show(s)`,
      },
      {
        label: 'Cancellation rate',
        value: `${pct(cancelled, list.length)}%`,
        sub: `${cancelled} of ${list.length} bookings`,
      },
      { label: 'Average fee', value: formatInr(averageFee), sub: 'per paid session held' },
      {
        label: 'Discounts given',
        value: formatInr(discounts),
        sub: `${list.filter((b) => b.discount).length} booking(s) with a code`,
      },
      {
        label: 'Packages sold',
        value: String(this.packageSales().length),
        sub: formatInr(packages),
      },
      { label: 'Outstanding', value: formatInr(outstanding), sub: 'booked but not paid' },
    ];
  });

  readonly monthly = computed<BarDatum[]>(() => {
    const today = todayIST();
    const out: BarDatum[] = [];
    let [y, m] = today.split('-').map(Number);
    const months: { key: string; label: string }[] = [];
    for (let i = 0; i < 12; i++) {
      months.unshift({ key: `${y}-${String(m).padStart(2, '0')}`, label: MONTHS[m - 1] });
      m--;
      if (m === 0) {
        m = 12;
        y--;
      }
    }
    for (const { key, label } of months) {
      const fees = this.store
        .bookings()
        .filter((b) => b.date.startsWith(key))
        .reduce((n, b) => n + this.received(b), 0);
      const packages = this.store
        .clientPackages()
        .filter(
          (p) => p.payment.status === 'paid' && (p.payment.paidAt || p.boughtAt).startsWith(key),
        )
        .reduce((n, p) => n + p.amount, 0);
      const total = fees + packages;
      out.push({
        label,
        value: total,
        display: total >= 1000 ? `₹${Math.round(total / 1000)}k` : formatInr(total),
        detail: `${formatInr(fees)} sessions · ${formatInr(packages)} packages`,
      });
    }
    return out;
  });

  // what one package session is worth, for therapist value and payouts
  private creditValue(b: BookingRecord): number {
    const p = this.store.clientPackages().find((x) => x.id === b.packageId);
    return p ? Math.round(p.amount / p.sessions) : 0;
  }

  readonly therapists = computed(() =>
    this.store.therapists().map((t) => {
      const mine = this.bookings().filter((b) => b.therapistId === t.id);
      const held = mine.filter((b) => b.status === 'completed');
      // a paid no-show is still income, and therapists are usually paid for the reserved time
      const paidTime = mine.filter(
        (b) => b.status === 'completed' || (b.status === 'no_show' && b.payment.status === 'paid'),
      );
      const value = paidTime.reduce(
        (n, b) => n + (b.payment.method === 'package' ? this.creditValue(b) : this.received(b)),
        0,
      );
      const share = t.payoutPercent ?? 0;
      return {
        id: t.id,
        name: t.name,
        held: held.length,
        noShows: mine.filter((b) => b.status === 'no_show').length,
        value,
        share,
        payout: Math.round((value * share) / 100),
      };
    }),
  );
  readonly totals = computed(() =>
    this.therapists().reduce(
      (n, t) => ({
        held: n.held + t.held,
        noShows: n.noShows + t.noShows,
        value: n.value + t.value,
        payout: n.payout + t.payout,
      }),
      { held: 0, noShows: 0, value: 0, payout: 0 },
    ),
  );

  readonly services = computed(() =>
    this.store.services().map((s) => {
      const mine = this.bookings().filter((b) => b.service === s.slug);
      const paid = mine.filter((b) => this.received(b) > 0);
      return {
        slug: s.slug,
        name: s.name,
        held: mine.filter((b) => b.status === 'completed').length,
        received: paid.reduce((n, b) => n + this.received(b), 0),
        paidCount: paid.length,
      };
    }),
  );

  readonly formats = computed<BarDatum[]>(() =>
    (['online', 'in_person'] as const).map((mode) => {
      const n = this.bookings().filter((b) => b.mode === mode && b.status === 'completed').length;
      return { label: this.names.modeName(mode), value: n, display: `${n} session(s)` };
    }),
  );

  /* ---------- website ---------- */

  readonly days = computed(() => this.store.analytics().filter((d) => this.inRange(d.date)));

  readonly webKpis = computed(() => {
    const d = this.days();
    const sum = (k: 'views' | 'visitors' | 'bookingStarts' | 'bookingsDone') =>
      d.reduce((n, x) => n + x[k], 0);
    const visitors = sum('visitors');
    return [
      {
        label: 'Visitors',
        value: visitors.toLocaleString('en-IN'),
        sub: `${sum('views').toLocaleString('en-IN')} page views`,
      },
      {
        label: 'Started booking',
        value: sum('bookingStarts').toLocaleString('en-IN'),
        sub: `${pct(sum('bookingStarts'), visitors)}% of visitors`,
      },
      {
        label: 'Finished booking',
        value: sum('bookingsDone').toLocaleString('en-IN'),
        sub: `${pct(sum('bookingsDone'), sum('bookingStarts'))}% of those who started`,
      },
      {
        label: 'Visitor to booking',
        value: `${visitors ? ((sum('bookingsDone') / visitors) * 100).toFixed(1) : 0}%`,
        sub: 'conversion rate',
      },
    ];
  });

  readonly weeklyVisitors = computed<BarDatum[]>(() => {
    const d = this.store.analytics();
    const end = this.range().to < todayIST() ? this.range().to : todayIST();
    const out: BarDatum[] = [];
    for (let w = 11; w >= 0; w--) {
      const to = addDays(end, -7 * w);
      const from = addDays(to, -6);
      const n = d.filter((x) => x.date >= from && x.date <= to).reduce((s, x) => s + x.visitors, 0);
      const label = new Date(from + 'T00:00:00Z').toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
      });
      out.push({ label, value: n, display: String(n), detail: `Week from ${label}` });
    }
    return out;
  });

  private totalBy(key: 'pages' | 'sources') {
    const totals = new Map<string, number>();
    for (const day of this.days())
      for (const [k, n] of Object.entries(day[key])) totals.set(k, (totals.get(k) ?? 0) + n);
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
  }

  readonly sources = computed<BarDatum[]>(() => {
    const list = this.totalBy('sources');
    const all = list.reduce((n, [, v]) => n + v, 0);
    return list.map(([label, value]) => ({
      label,
      value,
      display: `${pct(value, all)}%`,
      detail: `${value} visitor(s)`,
    }));
  });

  readonly pages = computed(() => {
    const list = this.totalBy('pages');
    const all = list.reduce((n, [, v]) => n + v, 0);
    return list.slice(0, 10).map(([page, views]) => ({ page, views, share: pct(views, all) }));
  });

  /* ---------- exports ---------- */

  private method(m: string) {
    return (
      PAYMENT_METHODS.find((x) => x.value === m)?.label ?? (m === 'package' ? 'Package credit' : m)
    );
  }

  // one line per payment, the way an accountant reads a ledger
  exportLedger(): void {
    const sessionRows = this.bookings()
      .filter((b) => b.payment.status !== 'unpaid' || b.status === 'completed')
      .map((b) => ({
        Date: b.date,
        Type: 'Session',
        Reference: b.id,
        Client: b.name,
        Service: this.names.serviceName(b.service),
        Therapist: this.names.therapistName(b.therapistId),
        Format: this.names.modeName(b.mode),
        Status: BOOKING_STATUS[b.status].label,
        'Fee before discount':
          b.payment.method === 'package' ? 0 : b.amount + (b.discount?.amount ?? 0),
        'Discount code': b.discount?.code ?? '',
        Discount: b.discount?.amount ?? 0,
        'Amount received': b.payment.status === 'refunded' ? 0 : this.received(b),
        Refunded: b.payment.status === 'refunded' ? b.amount : 0,
        'Payment method': this.method(b.payment.method),
        'Payment reference': b.payment.reference,
        'Paid on': b.payment.paidAt.slice(0, 10),
      }));
    const packageRows = this.store
      .clientPackages()
      .filter((p) => p.payment.status !== 'unpaid' && this.inRange(p.payment.paidAt || p.boughtAt))
      .map((p: ClientPackage) => ({
        Date: (p.payment.paidAt || p.boughtAt).slice(0, 10),
        Type: 'Package sale',
        Reference: p.id,
        Client: p.name,
        Service: `${this.store.packages().find((x) => x.id === p.packageId)?.name ?? 'Package'} (${p.sessions} sessions)`,
        Therapist: '',
        Format: '',
        Status: p.payment.status === 'refunded' ? 'Refunded' : 'Paid',
        'Fee before discount': p.amount,
        'Discount code': '',
        Discount: 0,
        'Amount received': p.payment.status === 'paid' ? p.amount : 0,
        Refunded: p.payment.status === 'refunded' ? p.amount : 0,
        'Payment method': this.method(p.payment.method),
        'Payment reference': p.payment.reference,
        'Paid on': p.payment.paidAt.slice(0, 10),
      }));
    const rows = [...sessionRows, ...packageRows].sort((a, b) => a.Date.localeCompare(b.Date));
    downloadCsv(this.fileName('ledger'), rows);
  }

  private fileName(kind: string) {
    const r = this.range();
    return this.period() === 'all'
      ? `room-to-breathe-${kind}-all.csv`
      : `room-to-breathe-${kind}-${r.from}-to-${r.to}.csv`;
  }

  exportPayouts(): void {
    downloadCsv(
      this.fileName('payouts'),
      this.therapists().map((t) => ({
        Therapist: t.name,
        'Sessions held': t.held,
        'No-shows': t.noShows,
        'Session value': t.value,
        'Share %': t.share,
        Payout: t.payout,
      })),
    );
  }
}
