import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Catalog } from '../core/catalog';
import { SeoService } from '../core/seo.service';
import { Art } from '../shared/art';
import { Icon } from '../shared/icon';
import { Reveal } from '../shared/reveal';
import { TherapistCard } from '../shared/therapist-card';
import { CtaBand, PageHero } from '../shared/sections';

@Component({
  selector: 'app-about',
  imports: [RouterLink, Art, Icon, Reveal, CtaBand, PageHero, TherapistCard],
  template: ` <app-page-hero
      [crumbs]="[['About us', 'about-us']]"
      eyebrow="About Room to Breathe"
      heading="A calm, private place to be heard"
      lead="Room to Breathe is a therapy practice in Chennai, online and in person, built on warmth, trust and respect."
    />
    <section class="section">
      <div class="container">
        <div class="row align-items-center g-5">
          <div class="col-lg-6" appReveal>
            <p class="eyebrow">Why we exist</p>
            <h2>Everyone deserves room to breathe.</h2>
            <p class="lead mt-3">
              Life rarely slows down long enough for us to notice what we are carrying. We created
              Room to Breathe so that support feels accessible, unhurried and personal, wherever you
              are.
            </p>
            <p class="text-muted-rtb">
              You can join online from a space where you already feel comfortable, or meet us in
              person in Chennai. Either way, each session is a calm, private place to explore what
              matters to you, at your own pace.
            </p>
          </div>
          <div class="col-lg-6" appReveal><app-art [variant]="1" /></div>
        </div>
      </div>
    </section>
    <section class="section bg-cream">
      <div class="container">
        <div class="section-head text-center" appReveal>
          <p class="eyebrow">What guides us</p>
          <h2>Our values</h2>
        </div>
        <div class="row g-4">
          @for (v of values; track v.title) {
            <div class="col-sm-6 col-lg-3">
              <div class="card h-100" appReveal>
                <div class="card-body">
                  <div class="icon-tile"><app-icon [name]="v.icon" /></div>
                  <h3>{{ v.title }}</h3>
                  <p class="mb-0">{{ v.text }}</p>
                </div>
              </div>
            </div>
          }
        </div>
      </div>
    </section>
    @if (lead(); as t) {
      <section class="section" id="therapist">
        <div class="container">
          <div class="row align-items-center g-5">
            <div class="col-lg-5" appReveal>
              @if (t.photo) {
                <img class="therapist-hero-photo" [src]="t.photo" [alt]="'Photo of ' + t.name" />
              } @else {
                <app-art [variant]="2" [captionTitle]="t.name" [captionText]="t.role" />
              }
            </div>
            <div class="col-lg-7" appReveal>
              <p class="eyebrow">{{ team().length ? 'Meet the team' : 'Meet your therapist' }}</p>
              <h2>{{ t.name }}</h2>
              <p class="text-muted-rtb">{{ t.role }}</p>
              @if (t.credentials || t.rciNumber || t.languages.length) {
                <ul class="therapist-facts">
                  @if (t.credentials) {
                    <li><app-icon name="book" />{{ t.credentials }}</li>
                  }
                  @if (t.rciNumber) {
                    <li>
                      <app-icon name="shield" />Registered with the Rehabilitation Council of India,
                      {{ t.rciNumber }}
                    </li>
                  }
                  @if (t.languages.length) {
                    <li><app-icon name="message" />Sessions in {{ t.languages.join(', ') }}</li>
                  }
                </ul>
              }
              @for (p of t.bio; track $index) {
                <p>{{ p }}</p>
              }
              <div class="d-flex flex-wrap gap-2">
                @for (f of t.focus; track f) {
                  <span class="pill">{{ f }}</span>
                }
              </div>
              <a class="btn btn-primary mt-4" routerLink="/book-online" fragment="book"
                >Book a session <app-icon name="arrow"
              /></a>
            </div>
          </div>
          @if (team().length) {
            <div class="row g-4 mt-4">
              @for (m of team(); track m.id) {
                <div class="col-md-6 col-lg-4" appReveal>
                  <app-therapist-card [therapist]="m" [fullBio]="true" />
                </div>
              }
            </div>
          }
        </div>
      </section>
    }
    <section class="section bg-sage">
      <div class="container">
        <div class="row g-5">
          <div class="col-lg-5" appReveal>
            <p class="eyebrow">Our approach</p>
            <h2>Evidence-informed, deeply human</h2>
          </div>
          <div class="col-lg-7 prose" appReveal>
            <p>
              We draw on well-researched therapeutic approaches and tailor them to each person.
              Depending on your needs, sessions may include:
            </p>
            <ul>
              <li>
                <strong>Cognitive Behavioural Therapy (CBT)</strong>: understanding the links
                between thoughts, feelings and actions, and building more supportive patterns.
              </li>
              <li>
                <strong>Mindfulness-based practices</strong>: learning to stay with difficult
                emotions with awareness and without judgement.
              </li>
              <li>
                <strong>Behavioural activation</strong>: small, meaningful steps that rebuild
                energy, connection and purpose.
              </li>
              <li>
                <strong>Person-centred and trauma-informed care</strong>: safety, choice and
                collaboration at every stage.
              </li>
              <li>
                <strong>Family and couple-focused work</strong>: improving communication and
                understanding within relationships.
              </li>
            </ul>
            <p>
              We are a psychological therapy practice and do not prescribe medication. Where it
              would help, we can guide you towards a psychiatrist and collaborate with your consent.
            </p>
          </div>
        </div>
      </div>
    </section>
    <app-cta-band />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutPage {
  private readonly catalog = inject(Catalog);
  protected readonly lead = computed(() => this.catalog.therapists()[0]);
  protected readonly team = computed(() => this.catalog.therapists().slice(1));
  protected readonly values = [
    {
      icon: 'heart',
      title: 'Warmth',
      text: 'You are met with kindness and patience, never judgement. Whatever you bring is welcome here.',
    },
    {
      icon: 'shield',
      title: 'Trust',
      text: 'Confidentiality is the foundation of everything we do, from private sessions to how notes are kept.',
    },
    {
      icon: 'users',
      title: 'Respect',
      text: 'Your culture, values, pace and boundaries guide the work. You stay in charge of your journey.',
    },
    {
      icon: 'compass',
      title: 'Evidence',
      text: 'Our approaches are grounded in psychological research and adapted thoughtfully to you.',
    },
  ];
  constructor() {
    inject(SeoService).set({
      path: 'about-us/',
      title: 'About Us',
      crumbs: [['About us', 'about-us/']],
      description:
        'Room to Breathe is a Chennai therapy practice, online and in person, built on warmth, trust and respect. Meet our therapists and our evidence-informed approach.',
    });
  }
}
