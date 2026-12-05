import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DataStore } from '../../../app/core/data-store';
import {
  addDays,
  fmtDate,
  fmtTime,
  freeDays,
  occupies,
  todayIST,
} from '../../../app/core/availability';
import { SERVICES } from '../../../app/data/content';
import { BookingRecord } from '../../../app/data/models';
import { BOOKING_STATUS, formatInr, serviceName } from '../../core/labels';
import { AdminCard } from '../../shared/admin-card';
import { BarChart, BarDatum } from '../../shared/bar-chart';

type Period = 'month' | '30' | '90' | 'all';
const ACTIVE = new Set(['confirmed', 'pending_payment', 'completed', 'no_show']);

@Component({
  selector: 'app-dashboard-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AdminCard, BarChart],
  templateUrl: './dashboard-page.html',
})
export class DashboardPage {
  private readonly store = inject(DataStore);
  readonly formatInr = formatInr;
  readonly serviceName = serviceName;
  readonly statusOf = BOOKING_STATUS;
  readonly today = todayIST();

  readonly periods: { key: Period; label: string }[] = [
    { key: 'month', label: 'This month' },
    { key: '30', label: 'Last 30 days' },
    { key: '90', label: 'Last 90 days' },
    { key: 'all', label: 'All time' },
  ];
  readonly period = signal<Period>('month');

  private readonly inPeriod = computed(() => {
    const p = this.period(),
      t = this.today;
    const from =
      p === 'month' ? t.slice(0, 8) + '01' : p === 'all' ? '0000' : addDays(t, -Number(p));
    const to = p === 'month' ? t.slice(0, 8) + '31' : t;
    return this.store.bookings().filter((b) => b.date >= from && b.date <= to);
  });

  readonly money = computed(() => {
    const rows = this.inPeriod();
    const sum = (xs: BookingRecord[]) => xs.reduce((n, b) => n + b.amount, 0);
    return {
      gross: sum(rows.filter((b) => b.status !== 'cancelled')),
      sessions: rows.filter((b) => b.status !== 'cancelled').length,
      collected: sum(rows.filter((b) => b.payment.status === 'paid')),
      outstanding: sum(rows.filter((b) => b.status === 'pending_payment')),
      refunded: sum(rows.filter((b) => b.payment.status === 'refunded')),
      refundedCount: rows.filter((b) => b.payment.status === 'refunded').length,
    };
  });

  readonly kpis = computed(() => {
    const all = this.store.bookings(),
      t = this.today,
      end7 = addDays(t, 6);
    const s = this.store.settings();
    const pending = all.filter((b) => b.status === 'pending_payment');
    return {
      next7: all.filter(
        (b) =>
          b.date >= t &&
          b.date <= end7 &&
          (b.status === 'confirmed' || b.status === 'pending_payment'),
      ).length,
      open7: s
        ? freeDays(
            { ...s, availability: { ...s.availability, daysAhead: 7, minNoticeHours: 0 } },
            all,
          ).reduce((n, d) => n + d.slots.length, 0)
        : 0,
      pendingCount: pending.length,
      pendingAmount: pending.reduce((n, b) => n + b.amount, 0),
      newEnquiries: this.store.enquiries().filter((e) => e.status === 'new').length,
      completed: this.inPeriod().filter((b) => b.status === 'completed').length,
      noShows: this.inPeriod().filter((b) => b.status === 'no_show').length,
      firstSessions: this.inPeriod().filter((b) => b.firstSession && b.status !== 'cancelled')
        .length,
    };
  });

  readonly attention = computed(() => {
    const all = this.store.bookings(),
      t = this.today,
      hold = this.store.settings()?.availability.holdMinutes ?? 15;
    const soon = addDays(t, 2);
    return {
      today: all.filter((b) => b.date === t && b.status === 'confirmed'),
      noLink: all.filter(
        (b) => b.date >= t && b.date <= soon && b.status === 'confirmed' && !b.meetingLink,
      ),
      expired: all.filter(
        (b) =>
          b.status === 'pending_payment' &&
          b.source === 'website' &&
          b.date >= t &&
          !occupies(b, hold),
      ),
      oldEnquiries: this.store
        .enquiries()
        .filter((e) => e.status === 'new' && Date.now() - Date.parse(e.createdAt) > 86400000),
    };
  });

  readonly upcoming = computed(() =>
    this.store
      .bookings()
      .filter(
        (b) => b.date >= this.today && (b.status === 'confirmed' || b.status === 'pending_payment'),
      )
      .slice(0, 6),
  );

  readonly weekly = computed<BarDatum[]>(() => {
    const d = new Date(this.today + 'T00:00:00Z');
    const monday = addDays(this.today, -((d.getUTCDay() + 6) % 7));
    return Array.from({ length: 9 }, (_, i) => {
      const start = addDays(monday, (i - 8) * 7),
        end = addDays(start, 6);
      const rows = this.store
        .bookings()
        .filter((b) => b.date >= start && b.date <= end && ACTIVE.has(b.status));
      const paid = rows
        .filter((b) => b.payment.status === 'paid')
        .reduce((n, b) => n + b.amount, 0);
      return {
        label: fmtDate(start, { day: 'numeric', month: 'short' }),
        value: rows.length,
        display: String(rows.length),
        detail: `${formatInr(paid)} paid`,
      };
    });
  });

  readonly byService = computed<BarDatum[]>(() =>
    SERVICES.map((s) => {
      const rows = this.inPeriod().filter(
        (b) => b.service === s.slug && b.payment.status === 'paid',
      );
      const value = rows.reduce((n, b) => n + b.amount, 0);
      return {
        label: s.name,
        value,
        display: formatInr(value),
        detail: `${rows.length} paid sessions`,
      };
    }).sort((a, b) => b.value - a.value),
  );

  when(b: BookingRecord) {
    const day =
      b.date === this.today
        ? 'Today'
        : b.date === addDays(this.today, 1)
          ? 'Tomorrow'
          : fmtDate(b.date);
    return `${day}, ${fmtTime(b.time)}`;
  }
}
