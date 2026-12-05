import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { LowerCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DataStore } from '../../../app/core/data-store';
import {
  addDays,
  fmtDate,
  fmtTime,
  occupies,
  therapistDays,
  todayIST,
} from '../../../app/core/availability';
import { waitMatches } from '../../../app/core/growth';
import { BookingRecord } from '../../../app/data/models';
import { BOOKING_STATUS, formatInr } from '../../core/labels';
import { Lookups } from '../../core/lookups';
import { Access } from '../../core/access';
import { sameClient } from '../../core/clients';
import { AdminCard } from '../../shared/admin-card';
import { BarChart, BarDatum } from '../../shared/bar-chart';

type Period = 'month' | '30' | '90' | 'all';
const ACTIVE = new Set(['confirmed', 'pending_payment', 'completed', 'no_show']);

@Component({
  selector: 'app-dashboard-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LowerCasePipe, AdminCard, BarChart],
  templateUrl: './dashboard-page.html',
})
export class DashboardPage {
  private readonly store = inject(DataStore);
  readonly formatInr = formatInr;
  readonly names = inject(Lookups);
  readonly access = inject(Access);
  readonly fmtDate = fmtDate;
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
    return this.access.bookings().filter((b) => b.date >= from && b.date <= to);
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
    const all = this.access.bookings(),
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
      open7: s ? this.openSlots(7) : 0,
      pendingCount: pending.length,
      pendingAmount: pending.reduce((n, b) => n + b.amount, 0),
      newEnquiries: this.enquiries().filter((e) => e.status === 'new').length,
      completed: this.inPeriod().filter((b) => b.status === 'completed').length,
      noShows: this.inPeriod().filter((b) => b.status === 'no_show').length,
      firstSessions: this.inPeriod().filter((b) => b.firstSession && b.status !== 'cancelled')
        .length,
    };
  });

  // therapists don't handle enquiries
  private readonly enquiries = computed(() =>
    this.access.seesEnquiries() ? this.store.enquiries() : [],
  );

  readonly attention = computed(() => {
    const all = this.access.bookings(),
      t = this.today,
      hold = this.store.settings()?.availability.holdMinutes ?? 15;
    const soon = addDays(t, 2);
    return {
      // said on the assessment they've had thoughts of self-harm; first thing to see
      safety: this.enquiries().filter((e) => e.safety && e.status === 'new'),
      today: all.filter((b) => b.date === t && b.status === 'confirmed'),
      noLink: all.filter(
        (b) =>
          b.mode === 'online' &&
          b.date >= t &&
          b.date <= soon &&
          b.status === 'confirmed' &&
          !b.meetingLink,
      ),
      expired: all.filter(
        (b) =>
          b.status === 'pending_payment' &&
          b.source === 'website' &&
          b.date >= t &&
          !occupies(b, hold),
      ),
      oldEnquiries: this.enquiries().filter(
        (e) => e.status === 'new' && !e.followUp && Date.now() - Date.parse(e.createdAt) > 86400000,
      ),
      // sessions this week where the client hasn't agreed to the consent yet
      noConsent: all.filter(
        (b) =>
          b.date >= t &&
          b.date <= addDays(t, 7) &&
          (b.status === 'confirmed' || b.status === 'pending_payment') &&
          !b.intake?.consentAt &&
          !this.store.bookings().some((x) => !!x.intake?.consentAt && sameClient(x, b)),
      ),
      followUps: this.enquiries().filter(
        (e) => e.status !== 'archived' && !!e.followUp && e.followUp <= t,
      ),
      // people waiting for a time that is now free
      waitlist: this.access.can('waitlist')
        ? this.store.waitlist().filter((w) => {
            const s = this.store.settings();
            const minutes = this.store.services().find((x) => x.slug === w.service)?.minutes ?? 60;
            return (
              w.status === 'waiting' &&
              !!s &&
              waitMatches(w, s, this.store.therapists(), this.store.bookings(), minutes, 1).length >
                0
            );
          })
        : [],
      contactMe: this.access.feedback().filter((f) => f.contactMe && !f.handled),
      // a next visit was suggested, it's (nearly) time, and nothing is booked yet
      nextVisits: all.filter(
        (b) =>
          b.status === 'completed' &&
          !!b.nextVisit?.date &&
          b.nextVisit.date <= addDays(t, 3) &&
          !all.some(
            (x) => x.id !== b.id && x.date > b.date && x.status !== 'cancelled' && sameClient(x, b),
          ),
      ),
    };
  });

  readonly upcoming = computed(() =>
    this.access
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
    this.store
      .services()
      .map((s) => {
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
      })
      .sort((a, b) => b.value - a.value),
  );

  readonly byTherapist = computed<BarDatum[]>(() =>
    this.access
      .therapists()
      .map((t) => {
        const rows = this.inPeriod().filter((b) => b.therapistId === t.id && ACTIVE.has(b.status));
        const inPerson = rows.filter((b) => b.mode === 'in_person').length;
        return {
          label: t.name,
          value: rows.length,
          display: String(rows.length),
          detail: `${rows.length - inPerson} online · ${inPerson} in person`,
        };
      })
      .filter((d) => d.value || this.access.therapists().length <= 6)
      .sort((a, b) => b.value - a.value),
  );

  // free start times across every active therapist over the next few days
  private openSlots(days: number): number {
    const s = this.store.settings();
    if (!s) return 0;
    const window = {
      ...s,
      availability: { ...s.availability, daysAhead: days, minNoticeHours: 0 },
    };
    let n = 0;
    for (const t of this.access.therapists().filter((x) => x.active))
      therapistDays(window, t, this.access.bookings()).forEach((slots) => (n += slots.length));
    return n;
  }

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
