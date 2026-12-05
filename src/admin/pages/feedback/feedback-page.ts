import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AgGridAngular } from 'ag-grid-angular';
import { ColDef, ICellRendererParams } from 'ag-grid-community';
import { DataStore } from '../../../app/core/data-store';
import { Feedback } from '../../../app/data/models';
import { Access } from '../../core/access';
import { AdminAlerts } from '../../core/alerts.service';
import { tenDigits } from '../../core/labels';
import { Lookups } from '../../core/lookups';
import { BarDatum, BarChart } from '../../shared/bar-chart';
import {
  adminGridTheme,
  badge,
  formatDate,
  pinRightOnWideScreens,
  rowButtons,
} from '../../shared/grid';
import { UiOnlyNote } from '../../shared/ui-only-note';

const RECOMMEND = {
  yes: { label: 'Yes', color: 'success' },
  maybe: { label: 'Maybe', color: 'warning' },
  no: { label: 'No', color: 'danger' },
};

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n);
const average = (list: number[]) =>
  list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0;

// Private feedback clients leave after a session. Therapists see only their own.
@Component({
  selector: 'app-feedback-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AgGridAngular, UiOnlyNote, BarChart],
  template: `
    <admin-ui-only-note api="/api/feedback" />
    <div class="row g-3 mb-3">
      @for (k of kpis(); track k.label) {
        <div class="col-6 col-lg-3">
          <div class="card border-0 shadow-sm h-100">
            <div class="card-body">
              <div class="small text-body-secondary">{{ k.label }}</div>
              <div class="fs-4 fw-semibold">{{ k.value }}</div>
              <div class="small text-body-secondary">{{ k.sub }}</div>
            </div>
          </div>
        </div>
      }
    </div>
    @if (toFollowUp().length) {
      <div class="alert alert-warning py-2">
        <strong>{{ toFollowUp().length }}</strong>
        {{ toFollowUp().length === 1 ? 'client asked' : 'clients asked' }} to be contacted. Their
        rows are marked "Contact me" below.
      </div>
    }
    <div class="row g-3 mb-3">
      @if (!access.therapistScope()) {
        <div class="col-lg-6">
          <div class="card border-0 shadow-sm h-100">
            <div class="card-body">
              <h2 class="h6">Average helpfulness by therapist</h2>
              <admin-bar-chart orientation="bar" [data]="byTherapist()" />
            </div>
          </div>
        </div>
      }
      <div [class]="access.therapistScope() ? 'col-12' : 'col-lg-6'">
        <div class="card border-0 shadow-sm h-100">
          <div class="card-body">
            <h2 class="h6">How sessions were rated</h2>
            <admin-bar-chart orientation="bar" [data]="spread()" />
          </div>
        </div>
      </div>
    </div>
    <div class="card border-0 shadow-sm">
      <div class="card-header bg-white d-flex flex-wrap align-items-center gap-2 py-3">
        <input
          type="search"
          class="form-control form-control-sm"
          style="max-width: 300px"
          placeholder="Search comments"
          aria-label="Search feedback"
          (input)="search.set($any($event.target).value)"
        />
        <div class="form-check form-switch mb-0 ms-2">
          <input
            class="form-check-input"
            type="checkbox"
            role="switch"
            id="fb-open"
            [checked]="onlyOpen()"
            (change)="onlyOpen.set($any($event.target).checked)"
          />
          <label class="form-check-label small" for="fb-open"
            >Only "contact me" not yet handled</label
          >
        </div>
      </div>
      <ag-grid-angular
        style="display: block; height: 460px"
        [theme]="theme"
        [rowData]="rows()"
        [columnDefs]="columns"
        [defaultColDef]="{
          sortable: true,
          filter: true,
          resizable: true,
          suppressHeaderMenuButton: true,
        }"
        [getRowId]="getRowId"
        [quickFilterText]="search()"
        [rowHeight]="54"
      />
    </div>
    <p class="small text-body-secondary mt-2">
      Ask for feedback from a completed booking ("Ask for feedback" sends the link on WhatsApp).
      Feedback is never published on the website.
    </p>
  `,
})
export class FeedbackPage {
  private readonly store = inject(DataStore);
  private readonly alerts = inject(AdminAlerts);
  private readonly names = inject(Lookups);
  readonly access = inject(Access);

  readonly theme = adminGridTheme;
  readonly search = signal('');
  readonly onlyOpen = signal(false);
  readonly getRowId = (p: { data: Feedback }) => p.data.id;

  readonly toFollowUp = computed(() =>
    this.access.feedback().filter((f) => f.contactMe && !f.handled),
  );
  readonly rows = computed(() => (this.onlyOpen() ? this.toFollowUp() : this.access.feedback()));

  readonly kpis = computed(() => {
    const list = this.access.feedback();
    // response rate only counts sessions we actually asked about
    const asked = this.access.bookings().filter((b) => b.feedbackAskedAt);
    const answered = asked.filter((b) => list.some((f) => f.bookingId === b.id)).length;
    const yes = list.filter((f) => f.recommend === 'yes').length;
    return [
      {
        label: 'Responses',
        value: String(list.length),
        sub: asked.length
          ? `${answered} of ${asked.length} asked replied (${Math.round((answered / asked.length) * 100)}%)`
          : 'none asked yet',
      },
      {
        label: 'Helpfulness',
        value: `${average(list.map((f) => f.rating)).toFixed(1)} / 5`,
        sub: 'average rating',
      },
      {
        label: 'Felt heard',
        value: `${average(list.map((f) => f.heard)).toFixed(1)} / 5`,
        sub: 'average rating',
      },
      {
        label: 'Would recommend',
        value: list.length ? `${Math.round((yes / list.length) * 100)}%` : '-',
        sub: `${yes} said yes`,
      },
    ];
  });

  readonly byTherapist = computed<BarDatum[]>(() =>
    this.store.therapists().map((t) => {
      const list = this.access.feedback().filter((f) => f.therapistId === t.id);
      const avg = average(list.map((f) => f.rating));
      return {
        label: t.name,
        value: avg,
        display: list.length ? avg.toFixed(1) : '-',
        detail: `${list.length} response(s)`,
      };
    }),
  );

  readonly spread = computed<BarDatum[]>(() =>
    [5, 4, 3, 2, 1].map((n) => {
      const count = this.access.feedback().filter((f) => f.rating === n).length;
      return { label: stars(n), value: count, display: String(count) };
    }),
  );

  readonly columns: ColDef<Feedback>[] = [
    {
      headerName: 'Date',
      field: 'createdAt',
      width: 125,
      sort: 'desc',
      valueFormatter: (p) => formatDate(p.value as string),
    },
    {
      headerName: 'Session',
      flex: 1,
      minWidth: 180,
      valueGetter: (p) =>
        p.data ? `${this.names.serviceName(p.data.service)} · ${p.data.bookingId}` : '',
    },
    {
      headerName: 'Therapist',
      width: 170,
      hide: !!this.access.therapistScope(),
      valueGetter: (p) => (p.data ? this.names.therapistName(p.data.therapistId) : ''),
    },
    {
      headerName: 'Helpful',
      field: 'rating',
      width: 120,
      valueFormatter: (p) => stars(p.value as number),
      cellClass: 'text-warning',
    },
    {
      headerName: 'Heard',
      field: 'heard',
      width: 120,
      valueFormatter: (p) => stars(p.value as number),
      cellClass: 'text-warning',
    },
    { headerName: 'Recommend', field: 'recommend', width: 120, cellRenderer: badge(RECOMMEND) },
    { headerName: 'Comment', field: 'comment', flex: 1.6, minWidth: 240, tooltipField: 'comment' },
    {
      headerName: 'Follow up',
      colId: 'follow',
      width: 130,
      valueGetter: (p) => (p.data?.contactMe ? (p.data.handled ? 'done' : 'open') : ''),
      cellRenderer: badge({
        open: { label: 'Contact me', color: 'warning' },
        done: { label: 'Handled', color: 'secondary' },
      }),
    },
    {
      headerName: 'Actions',
      colId: 'actions',
      width: 200,
      sortable: false,
      filter: false,
      pinned: pinRightOnWideScreens(),
      cellRenderer: rowButtons<Feedback>((f) =>
        f.contactMe && !f.handled
          ? [
              {
                label: 'WhatsApp',
                className: 'btn-outline-success',
                onClick: (x) => this.contact(x),
              },
              {
                label: 'Handled',
                className: 'btn-outline-secondary',
                onClick: (x) => void this.handled(x),
              },
            ]
          : [],
      ),
    },
  ];

  contact(f: Feedback): void {
    const b = this.store.bookings().find((x) => x.id === f.bookingId);
    if (!b) return;
    const text = `Hello ${b.name.split(' ')[0]}, thank you for your feedback on your session with Room to Breathe. You asked us to get in touch, so we're here whenever you'd like to talk.`;
    window.open(
      `https://wa.me/91${tenDigits(b.phone)}?text=${encodeURIComponent(text)}`,
      '_blank',
      'noopener',
    );
  }

  async handled(f: Feedback): Promise<void> {
    await this.store.updateFeedback(f.id, { handled: true });
    void this.alerts.toast('Marked as handled');
  }
}
