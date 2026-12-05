import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SITE } from '../data/content';
import { BookingRecord, Recommend } from '../data/models';
import { Catalog } from '../core/catalog';
import { DataStore } from '../core/data-store';
import { SeoService } from '../core/seo.service';
import { fmtDate } from '../core/availability';
import { PageHero } from '../shared/sections';

type State = 'loading' | 'missing' | 'early' | 'given' | 'form' | 'thanks';

// Reached from the link the practice sends after a session: /feedback?ref=RTB-XXXXX.
// Answers are private to the practice and are never shown on the website.
@Component({
  selector: 'app-feedback',
  imports: [PageHero, ReactiveFormsModule, RouterLink],
  template: `<app-page-hero
      [crumbs]="[['Feedback', 'feedback']]"
      eyebrow="Your session"
      heading="How was your session?"
      lead="Two minutes of honest feedback helps us look after you better. Your answers go only to the practice and are never published."
    />
    <section class="section">
      <div class="container narrow">
        @switch (state()) {
          @case ('loading') {
            <p class="text-muted-rtb">Loading…</p>
          }
          @case ('missing') {
            <p>
              We couldn't find that session. Please use the link we sent you, or write to
              <a [href]="'mailto:' + site.email">{{ site.email }}</a>.
            </p>
          }
          @case ('early') {
            <p>
              This feedback form opens after your session. If you'd like to tell us something before
              then, please <a routerLink="/contact-us">get in touch</a>.
            </p>
          }
          @case ('given') {
            <p>Thank you, we already have your feedback for this session.</p>
          }
          @case ('thanks') {
            <div class="booking-done" tabindex="-1">
              <h2>Thank you</h2>
              <p class="mb-0">
                We read every response.
                @if (form.controls.contactMe.value) {
                  Someone from the practice will get in touch with you soon.
                }
              </p>
            </div>
          }
          @case ('form') {
            <form class="card-soft p-4" [formGroup]="form" (ngSubmit)="send()" novalidate>
              <p class="small text-muted-rtb">
                {{ summary() }}
              </p>
              <fieldset class="mb-4">
                <legend class="form-label">How helpful did the session feel? *</legend>
                <div class="rating">
                  @for (n of scale; track n) {
                    <input
                      type="radio"
                      [id]="'f-rating-' + n"
                      formControlName="rating"
                      [value]="n"
                      name="rating"
                    />
                    <label [for]="'f-rating-' + n">{{ n }}</label>
                  }
                </div>
                <small class="text-muted-rtb">1 = not helpful, 5 = very helpful</small>
              </fieldset>
              <fieldset class="mb-4">
                <legend class="form-label">Did you feel heard and respected? *</legend>
                <div class="rating">
                  @for (n of scale; track n) {
                    <input
                      type="radio"
                      [id]="'f-heard-' + n"
                      formControlName="heard"
                      [value]="n"
                      name="heard"
                    />
                    <label [for]="'f-heard-' + n">{{ n }}</label>
                  }
                </div>
              </fieldset>
              <fieldset class="mb-4">
                <legend class="form-label">
                  Would you recommend us to someone close to you? *
                </legend>
                <div class="rating">
                  @for (r of recommend; track r.id) {
                    <input
                      type="radio"
                      [id]="'f-rec-' + r.id"
                      formControlName="recommend"
                      [value]="r.id"
                      name="recommend"
                    />
                    <label [for]="'f-rec-' + r.id">{{ r.label }}</label>
                  }
                </div>
              </fieldset>
              <div class="mb-3">
                <label class="form-label" for="f-comment">Anything you'd like us to know?</label>
                <textarea
                  id="f-comment"
                  class="form-control"
                  rows="4"
                  formControlName="comment"
                  placeholder="What helped, what could be better…"
                ></textarea>
              </div>
              <div class="form-check mb-4">
                <input
                  class="form-check-input"
                  type="checkbox"
                  id="f-contact"
                  formControlName="contactMe"
                />
                <label class="form-check-label" for="f-contact">
                  I'd like someone from the practice to contact me about this
                </label>
              </div>
              @if (form.invalid && form.touched) {
                <p class="invalid-msg">Please answer the three questions marked *.</p>
              }
              <button class="btn btn-primary" type="submit" [disabled]="sending()">
                Send feedback
              </button>
            </form>
            <p class="small text-muted-rtb mt-3">
              If you're in crisis or feel unsafe, please don't wait for a reply here: call your
              local emergency number or go to the nearest hospital.
            </p>
          }
        }
      </div>
    </section>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FeedbackPage {
  // the router passes undefined when there's no ?ref= in the link
  readonly ref = input('', { transform: (v: string | undefined) => v ?? '' });

  protected readonly site = SITE;
  protected readonly scale = [1, 2, 3, 4, 5];
  protected readonly recommend: { id: Recommend; label: string }[] = [
    { id: 'yes', label: 'Yes' },
    { id: 'maybe', label: 'Maybe' },
    { id: 'no', label: 'No' },
  ];
  protected readonly state = signal<State>('loading');
  protected readonly sending = signal(false);
  private booking: BookingRecord | null = null;

  private readonly store = inject(DataStore);
  private readonly catalog = inject(Catalog);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    rating: [0, Validators.min(1)],
    heard: [0, Validators.min(1)],
    recommend: ['' as Recommend | '', Validators.required],
    comment: ['', Validators.maxLength(2000)],
    contactMe: [false],
  });

  constructor() {
    inject(SeoService).set({
      path: 'feedback/',
      title: 'Session feedback',
      crumbs: [['Feedback', 'feedback/']],
      description: 'Private feedback after a session with Room to Breathe.',
      noindex: true,
    });
    afterNextRender(async () => {
      await this.store.load();
      const id = this.ref().trim().toUpperCase();
      const b = this.store.bookings().find((x) => x.id === id) ?? null;
      this.booking = b;
      if (!b) this.state.set('missing');
      else if (this.store.feedback().some((f) => f.bookingId === b.id)) this.state.set('given');
      else if (b.status !== 'completed') this.state.set('early');
      else this.state.set('form');
    });
  }

  protected summary(): string {
    const b = this.booking;
    if (!b) return '';
    const service = this.catalog.service(b.service)?.name ?? 'Session';
    return `${service} on ${fmtDate(b.date, { day: 'numeric', month: 'long', year: 'numeric' })}`;
  }

  protected async send() {
    const b = this.booking;
    if (!b || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.sending.set(true);
    try {
      await this.store.createFeedback({
        bookingId: b.id,
        therapistId: b.therapistId,
        service: b.service,
        rating: v.rating,
        heard: v.heard,
        recommend: v.recommend as Recommend,
        comment: v.comment.trim(),
        contactMe: v.contactMe,
      });
      this.state.set('thanks');
    } finally {
      this.sending.set(false);
    }
  }
}
