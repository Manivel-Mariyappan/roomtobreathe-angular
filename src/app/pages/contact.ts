import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SITE } from '../data/content';
import { FormService } from '../core/form.service';
import { DataStore } from '../core/data-store';
import { SeoService } from '../core/seo.service';
import { Icon } from '../shared/icon';
import { CrisisBox, PageHero } from '../shared/sections';

@Component({
  selector: 'app-contact',
  imports: [ReactiveFormsModule, RouterLink, Icon, CrisisBox, PageHero],
  template: ` <app-page-hero
      [crumbs]="[['Contact', 'contact-us']]"
      eyebrow="Get in touch"
      heading="Start your journey today"
      lead="Whether you'd like to book a first session or have a question about how we work, we're here to help. We'll get back to you as soon as we can."
    />
    <section class="section">
      <div class="container">
        <div class="row g-5 align-items-start">
          <div class="col-lg-7">
            <div class="card">
              <div class="card-body p-4 p-md-5">
                <h2 class="h3 mb-4">Send us a message</h2>
                <form [formGroup]="form" (ngSubmit)="send()" novalidate class="d-grid gap-3">
                  <input
                    type="text"
                    formControlName="_gotcha"
                    tabindex="-1"
                    autocomplete="off"
                    class="d-none"
                    aria-hidden="true"
                  />
                  <div class="row g-3">
                    <div class="col-md-6">
                      <label class="form-label" for="c-name">Full name *</label>
                      <input
                        class="form-control"
                        id="c-name"
                        formControlName="name"
                        name="name"
                        autocomplete="name"
                        [class.is-invalid]="bad('name')"
                      />
                      <div class="invalid-feedback">Please enter your name.</div>
                    </div>
                    <div class="col-md-6">
                      <label class="form-label" for="c-email">Email address *</label>
                      <input
                        class="form-control"
                        id="c-email"
                        type="email"
                        formControlName="email"
                        name="email"
                        autocomplete="email"
                        [class.is-invalid]="bad('email')"
                      />
                      <div class="invalid-feedback">Please enter a valid email.</div>
                    </div>
                    <div class="col-md-6">
                      <label class="form-label" for="c-phone"
                        >Phone <span class="fw-normal text-muted-rtb">(optional)</span></label
                      >
                      <input
                        class="form-control"
                        id="c-phone"
                        type="tel"
                        formControlName="phone"
                        autocomplete="tel"
                      />
                    </div>
                    <div class="col-md-6">
                      <label class="form-label" for="c-subject">Subject *</label>
                      <select
                        class="form-select"
                        id="c-subject"
                        formControlName="subject"
                        name="subject"
                        [class.is-invalid]="bad('subject')"
                      >
                        <option value="">Choose a topic</option>
                        @for (s of subjects; track s) {
                          <option>{{ s }}</option>
                        }
                      </select>
                      <div class="invalid-feedback">Please choose a subject.</div>
                    </div>
                  </div>
                  <div>
                    <label class="form-label" for="c-msg">Message *</label>
                    <textarea
                      class="form-control"
                      id="c-msg"
                      rows="5"
                      formControlName="message"
                      name="message"
                      [class.is-invalid]="bad('message')"
                    ></textarea>
                    <div class="invalid-feedback">Please write a short message.</div>
                  </div>
                  <fieldset>
                    <legend class="form-label">Preferred way to reply</legend>
                    <div class="choices">
                      @for (r of ['Email', 'Phone']; track r) {
                        <label class="choice"
                          ><input type="radio" formControlName="replyBy" [value]="r" /><span>{{
                            r
                          }}</span></label
                        >
                      }
                    </div>
                  </fieldset>
                  <div class="form-check">
                    <input
                      class="form-check-input"
                      type="checkbox"
                      id="c-consent"
                      formControlName="consent"
                      name="consent"
                      [class.is-invalid]="bad('consent')"
                    />
                    <label class="form-check-label small text-muted-rtb" for="c-consent"
                      >I agree that Room to Breathe may use these details to respond to me, as
                      described in the <a routerLink="/privacy-policy">privacy policy</a>.</label
                    >
                    <div class="invalid-feedback">Please confirm to continue.</div>
                  </div>
                  <div>
                    <button class="btn btn-accent" type="submit" [disabled]="sending()">
                      {{ sending() ? 'Sending…' : 'Send message' }} <app-icon name="arrow" />
                    </button>
                  </div>
                  @if (status()) {
                    <div
                      class="form-status"
                      [class.error]="isError()"
                      [class.success]="!isError()"
                      role="status"
                      tabindex="-1"
                    >
                      {{ status() }}
                    </div>
                  }
                </form>
              </div>
            </div>
          </div>
          <div class="col-lg-5">
            <ul class="contact-list list-unstyled">
              <li>
                <span class="icon-tile"><app-icon name="mail" /></span
                ><span
                  ><strong>Email</strong
                  ><a [href]="'mailto:' + site.email">{{ site.email }}</a></span
                >
              </li>
              @if (site.phone) {
                <li>
                  <span class="icon-tile"><app-icon name="phone" /></span
                  ><span
                    ><strong>Phone</strong
                    ><a [href]="'tel:' + site.phone.replaceAll(' ', '')">{{ site.phone }}</a></span
                  >
                </li>
              }
              @if (site.whatsapp) {
                <li>
                  <span class="icon-tile"><app-icon name="whatsapp" /></span
                  ><span
                    ><strong>WhatsApp</strong
                    ><a [href]="'https://wa.me/' + site.whatsapp" target="_blank" rel="noopener"
                      >Message us</a
                    ></span
                  >
                </li>
              }
              <li>
                <span class="icon-tile"><app-icon name="clock" /></span
                ><span><strong>Hours</strong>{{ site.hours }}</span>
              </li>
              <li>
                <span class="icon-tile"><app-icon name="pin" /></span
                ><span
                  ><strong>Based in</strong>{{ site.city }}, {{ site.country }}. All sessions are
                  online.</span
                >
              </li>
            </ul>
            <app-crisis-box />
            <p class="text-muted-rtb mt-3">
              Looking for quick answers? Visit our <a routerLink="/faq">FAQ</a>.
            </p>
          </div>
        </div>
      </div>
    </section>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactPage {
  protected readonly site = SITE;
  protected readonly subjects = [
    'Booking a first session',
    'Question about services or fees',
    'Rescheduling an appointment',
    'Child or adolescent support',
    'Careers',
    'Something else',
  ];
  protected readonly sending = signal(false);
  protected readonly status = signal('');
  protected readonly isError = signal(false);
  private readonly forms = inject(FormService);
  private readonly store = inject(DataStore);
  private readonly host = inject(ElementRef<HTMLElement>);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phone: [''],
    subject: ['', Validators.required],
    message: ['', Validators.required],
    replyBy: ['Email'],
    consent: [false, Validators.requiredTrue],
    _gotcha: [''],
  });

  constructor() {
    inject(SeoService).set({
      path: 'contact-us/',
      title: 'Contact Us',
      crumbs: [['Contact', 'contact-us/']],
      description:
        'Contact Room to Breathe, an online therapy practice in Chennai. Ask a question, book a first session or get help choosing the right support.',
    });
  }

  protected bad(n: keyof typeof this.form.controls) {
    const c = this.form.controls[n];
    return c.invalid && c.touched;
  }

  protected async send() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      (this.host.nativeElement as HTMLElement)
        .querySelector<HTMLElement>('.is-invalid, .ng-invalid:not(form)')
        ?.focus();
      return;
    }
    this.sending.set(true);
    this.status.set('');
    this.isError.set(false);
    const v = this.form.getRawValue();
    try {
      if (v._gotcha) {
        this.status.set("Thank you. Your message has been sent, and we'll be in touch soon.");
        return;
      }
      let saved = false;
      try {
        await this.store.createEnquiry({
          name: v.name,
          email: v.email,
          phone: v.phone,
          subject: v.subject,
          message: v.message,
          replyBy: v.replyBy,
        });
        saved = true;
      } catch {
        /* store unavailable */
      }
      const payload = {
        name: v.name,
        email: v.email,
        phone: v.phone,
        subject: v.subject,
        message: v.message,
        reply_by: v.replyBy,
      };
      // mail app only if nothing else could take the message
      const via =
        this.forms.hasEndpoint || !saved
          ? await this.forms.submit(`Website enquiry: ${v.subject}`, payload)
          : 'sent';
      this.status.set(
        via === 'sent'
          ? "Thank you. Your message has been sent, and we'll be in touch soon."
          : 'Your email app has opened with your message. Please press send so it reaches us.',
      );
      if (via === 'sent') this.form.reset();
    } catch {
      this.isError.set(true);
      this.status.set(`Sorry, your message could not be sent. Please email us at ${SITE.email}.`);
    } finally {
      this.sending.set(false);
    }
  }
}
