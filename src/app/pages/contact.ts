import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { Catalog } from '../core/catalog';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NgSelectComponent } from '@ng-select/ng-select';
import { SITE } from '../data/content';
import { FormService } from '../core/form.service';
import { DataStore } from '../core/data-store';
import { SeoService } from '../core/seo.service';
import { Icon } from '../shared/icon';
import { Reveal } from '../shared/reveal';
import { CrisisBox, PageHero } from '../shared/sections';

@Component({
  selector: 'app-contact',
  imports: [ReactiveFormsModule, RouterLink, NgSelectComponent, Icon, Reveal, CrisisBox, PageHero],
  template: ` <app-page-hero
      [crumbs]="[['Contact', 'contact-us']]"
      eyebrow="Get in touch"
      heading="Start your journey today"
      lead="Whether you'd like to book a first session or have a question about how we work, we're here to help. We'll get back to you as soon as we can."
    />
    <section class="section">
      <div class="container">
        <div class="row g-5 align-items-start">
          <div class="col-lg-7" appReveal>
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
                      <ng-select
                        class="rtb-select"
                        labelForId="c-subject"
                        formControlName="subject"
                        [items]="subjects"
                        [clearable]="false"
                        placeholder="Choose a topic"
                        notFoundText="No matching topic"
                        [class.is-invalid]="bad('subject')"
                      />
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
                      @for (r of ['Email', 'Phone', 'WhatsApp']; track r) {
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
                  <div class="d-flex flex-wrap align-items-center gap-2">
                    <button class="btn btn-accent" type="submit" [disabled]="sending()">
                      {{ sending() ? 'Sending…' : 'Send message' }} <app-icon name="arrow" />
                    </button>
                    @if (site.whatsapp) {
                      <span class="small text-muted-rtb px-1">or</span>
                      <button
                        class="btn btn-whatsapp"
                        type="button"
                        (click)="sendWhatsApp()"
                        [disabled]="sending()"
                      >
                        <app-icon name="whatsapp" /> Send on WhatsApp
                      </button>
                    }
                  </div>
                  @if (site.whatsapp) {
                    <p class="small text-muted-rtb mb-0">
                      WhatsApp opens with your message ready to send. Email is optional for
                      WhatsApp.
                    </p>
                  }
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
          <div class="col-lg-5" appReveal>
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
                  ><strong>Visit us</strong>{{ place().address || place().location }}.
                  @if (catalog.offersInPerson()) {
                    In-person sessions by appointment; online sessions from anywhere.
                  } @else {
                    All sessions are online.
                  }
                </span>
              </li>
            </ul>
            @if (mapEmbed(); as src) {
              <div class="map-card mb-4">
                <iframe
                  [src]="src"
                  title="Map showing the Room to Breathe practice"
                  loading="lazy"
                  referrerpolicy="no-referrer-when-downgrade"
                ></iframe>
                <a
                  class="btn btn-outline-primary btn-sm"
                  [href]="place().mapUrl || mapSearch()"
                  target="_blank"
                  rel="noopener"
                  ><app-icon name="pin" /> Get directions</a
                >
              </div>
            }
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
  protected readonly catalog = inject(Catalog);
  protected readonly place = this.catalog.inPerson;
  private readonly sanitizer = inject(DomSanitizer);
  protected readonly mapSearch = computed(
    () =>
      'https://www.google.com/maps/search/?api=1&query=' +
      encodeURIComponent(this.place().address || this.place().location),
  );
  // Google's keyless embed; the address is our own text, so it's safe to trust as a URL
  protected readonly mapEmbed = computed(() => {
    const q = this.place().address || this.place().location;
    return q
      ? this.sanitizer.bypassSecurityTrustResourceUrl(
          `https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed`,
        )
      : null;
  });
  protected readonly subjects = [
    'Booking a first session',
    'Question about services or fees',
    'Rescheduling an appointment',
    'Child or adolescent support',
    'Reduced fee (concession)',
    'Workshops or corporate wellbeing',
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
    // null rather than '' so the dropdown shows its placeholder
    subject: new FormControl<string | null>(null, Validators.required),
    message: ['', Validators.required],
    replyBy: ['Email'],
    consent: [false, Validators.requiredTrue],
    _gotcha: [''],
  });
  // links like /contact-us?topic=Careers open with that subject chosen
  readonly topic = input<string | undefined>();

  constructor() {
    effect(() => {
      const t = this.topic();
      if (t && this.subjects.includes(t)) this.form.controls.subject.setValue(t);
    });
    inject(SeoService).set({
      path: 'contact-us/',
      title: 'Contact Us',
      crumbs: [['Contact', 'contact-us/']],
      description:
        'Contact Room to Breathe, a therapy practice in Anna Nagar, Chennai, online and in person. Call or WhatsApp 97869 95053, ask a question or book a first session.',
    });
  }

  // WhatsApp needs a name and a message; email is optional there
  protected async sendWhatsApp() {
    const c = this.form.controls;
    const need = [c.name, c.subject, c.message, c.consent];
    need.forEach((x) => x.markAsTouched());
    if (need.some((x) => x.invalid)) {
      (this.host.nativeElement as HTMLElement).querySelector<HTMLElement>('.is-invalid')?.focus();
      return;
    }
    const v = this.form.getRawValue();
    const subject = v.subject ?? '';
    const text = `Hello Room to Breathe, I'm ${v.name.trim()}.\n${subject}: ${v.message.trim()}`;
    // open first, while the click still counts, or the browser may block the new tab
    window.open(
      `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`,
      '_blank',
      'noopener',
    );
    try {
      await this.store.createEnquiry({
        name: v.name.trim(),
        email: c.email.valid ? v.email.trim() : '',
        phone: v.phone.trim(),
        subject,
        message: v.message.trim(),
        replyBy: 'WhatsApp',
        channel: 'whatsapp',
      });
    } catch {
      /* the WhatsApp message itself still reaches us */
    }
    this.isError.set(false);
    this.status.set(
      'WhatsApp has opened with your message. Please press send there so it reaches us.',
    );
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
    const subject = v.subject ?? '';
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
          subject,
          message: v.message,
          replyBy: v.replyBy,
          channel: 'website',
        });
        saved = true;
      } catch {
        /* store unavailable */
      }
      const payload = {
        name: v.name,
        email: v.email,
        phone: v.phone,
        subject,
        message: v.message,
        reply_by: v.replyBy,
      };
      // mail app only if nothing else could take the message
      const via =
        this.forms.hasEndpoint || !saved
          ? await this.forms.submit(`Website enquiry: ${subject}`, payload)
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
