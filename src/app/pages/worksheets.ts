import { ChangeDetectionStrategy, Component, DOCUMENT, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { SeoService } from '../core/seo.service';
import { Reveal } from '../shared/reveal';
import { CrisisBox, PageHero } from '../shared/sections';

interface Sheet {
  slug: string;
  title: string;
  intro: string;
}

// Printable self-help sheets. "Print or save as PDF" prints only the sheet you chose,
// so there are no PDF files to keep in step with the page.
@Component({
  selector: 'app-worksheets',
  imports: [RouterLink, Reveal, CrisisBox, PageHero],
  template: ` <app-page-hero
      [crumbs]="[
        ['Resources', 'blogs-resources'],
        ['Self-help worksheets', 'self-help-worksheets'],
      ]"
      eyebrow="Free to download"
      heading="Self-help worksheets"
      lead="Simple sheets our therapists use with clients. Print them, or save them as a PDF to fill in on your phone or computer. They work well on their own and even better alongside therapy."
    />
    <section class="section">
      <div class="container narrow">
        <nav class="d-flex flex-wrap gap-2 mb-5 no-print" aria-label="Worksheets on this page">
          @for (s of sheets; track s.slug) {
            <a class="pill" [href]="'#' + s.slug" (click)="jump($event, s.slug)">{{ s.title }}</a>
          }
        </nav>
        @for (s of sheets; track s.slug) {
          <article class="worksheet" [id]="s.slug" appReveal>
            <header class="worksheet-head">
              <div>
                <p class="eyebrow mb-1">Room to Breathe · worksheet</p>
                <h2 class="h3 mb-1">{{ s.title }}</h2>
                <p class="mb-0 text-muted-rtb">{{ s.intro }}</p>
              </div>
              <button
                type="button"
                class="btn btn-outline-primary no-print"
                (click)="print(s.slug)"
              >
                Print or save as PDF
              </button>
            </header>

            @switch (s.slug) {
              @case ('thought-record') {
                <div class="table-responsive">
                  <table class="table worksheet-table">
                    <thead>
                      <tr>
                        <th scope="col">What happened?</th>
                        <th scope="col">How I felt (0 to 100)</th>
                        <th scope="col">Thoughts that came up</th>
                        <th scope="col">Another way to see it</th>
                        <th scope="col">How I feel now (0 to 100)</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (r of [1, 2, 3, 4]; track r) {
                        <tr>
                          @for (c of [1, 2, 3, 4, 5]; track c) {
                            <td></td>
                          }
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
                <p class="small mb-0">
                  <strong>Finding another way to see it:</strong> What would I say to a friend who
                  thought this? What is the evidence for and against it? Am I mind-reading or
                  expecting the worst? How will this matter in a year?
                </p>
              }
              @case ('mood-tracker') {
                <div class="table-responsive">
                  <table class="table worksheet-table">
                    <thead>
                      <tr>
                        <th scope="col">Day</th>
                        <th scope="col">Mood (1 to 10)</th>
                        <th scope="col">Hours slept</th>
                        <th scope="col">Energy (1 to 10)</th>
                        <th scope="col">One thing that helped</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (d of days; track d) {
                        <tr>
                          <th scope="row">{{ d }}</th>
                          @for (c of [1, 2, 3, 4]; track c) {
                            <td></td>
                          }
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
                <p class="small mb-0">
                  At the end of the week, look for patterns. Which days felt lighter, and what was
                  different about them? Bring this sheet to your next session if you have one.
                </p>
              }
              @case ('grounding') {
                <div class="row g-4">
                  <div class="col-md-7">
                    <h3 class="h6">5, 4, 3, 2, 1: come back to the present</h3>
                    <ol class="worksheet-lines">
                      <li>5 things I can <strong>see</strong></li>
                      <li>4 things I can <strong>touch</strong></li>
                      <li>3 things I can <strong>hear</strong></li>
                      <li>2 things I can <strong>smell</strong></li>
                      <li>1 thing I can <strong>taste</strong></li>
                    </ol>
                  </div>
                  <div class="col-md-5">
                    <h3 class="h6">Box breathing</h3>
                    <ol class="small">
                      <li>Breathe in slowly for 4 counts</li>
                      <li>Hold gently for 4</li>
                      <li>Breathe out for 4</li>
                      <li>Hold for 4, then begin again</li>
                    </ol>
                    <p class="small">Four to six rounds is usually enough to feel steadier.</p>
                    <h3 class="h6 mt-3">My calming phrase</h3>
                    <div class="worksheet-line"></div>
                  </div>
                </div>
              }
              @case ('safety-plan') {
                <p class="small">
                  Fill this in when you feel calm, ideally with your therapist, and keep it
                  somewhere easy to find. Work down the steps until you feel safer.
                </p>
                <ol class="worksheet-steps">
                  @for (step of safetySteps; track step.title) {
                    <li>
                      <strong>{{ step.title }}</strong>
                      <span class="small text-muted-rtb d-block">{{ step.hint }}</span>
                      <div class="worksheet-line"></div>
                      <div class="worksheet-line"></div>
                    </li>
                  }
                  <li>
                    <strong>Professionals and services I can contact</strong>
                    <span class="small d-block">
                      My therapist: ____________________ · Tele-MANAS: <strong>14416</strong> (free,
                      24×7) · Emergency: <strong>112</strong> · Nearest hospital:
                      ____________________
                    </span>
                  </li>
                </ol>
              }
            }
            <p class="worksheet-foot">
              Not a replacement for professional care. In crisis, call Tele-MANAS on 14416 or
              emergency services on 112.
            </p>
          </article>
        }
        <div class="no-print mt-5">
          <app-crisis-box />
          <p class="mt-4 mb-0">
            Want help using these? <a routerLink="/book-online">Book a session</a> or start with a
            free discovery call.
          </p>
        </div>
      </div>
    </section>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorksheetsPage {
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  protected readonly sheets: Sheet[] = [
    {
      slug: 'thought-record',
      title: 'Thought record',
      intro:
        'When a strong feeling shows up, write down what happened and what went through your mind, then look for a kinder, more balanced view.',
    },
    {
      slug: 'mood-tracker',
      title: 'Weekly mood and sleep tracker',
      intro: 'A minute a day to notice how mood, sleep and energy move together over a week.',
    },
    {
      slug: 'grounding',
      title: 'Grounding and breathing card',
      intro: 'Two quick ways to steady yourself when anxiety or panic rises. Keep it in your bag.',
    },
    {
      slug: 'safety-plan',
      title: 'My safety plan',
      intro:
        'A personal plan for difficult moments, used by therapists around the world. It helps to have it ready before you need it.',
    },
  ];
  protected readonly safetySteps = [
    {
      title: 'My warning signs',
      hint: 'Thoughts, feelings or situations that tell me a hard time is starting',
    },
    {
      title: 'Things I can do on my own to cope',
      hint: 'A walk, music, a shower, breathing, writing',
    },
    {
      title: 'People and places that take my mind off things',
      hint: 'A friend to chat with, a café, a temple, a park',
    },
    { title: 'People I can ask for help', hint: 'Names and phone numbers' },
    {
      title: 'Making my surroundings safer',
      hint: 'What I can put away or ask someone to keep for me',
    },
    { title: 'My reasons to keep going', hint: 'People, pets, hopes and plans that matter to me' },
  ];

  constructor() {
    inject(SeoService).set({
      path: 'self-help-worksheets/',
      title: 'Free Self-help Worksheets',
      crumbs: [
        ['Resources', 'blogs-resources/'],
        ['Self-help worksheets', 'self-help-worksheets/'],
      ],
      description:
        'Free printable worksheets from Room to Breathe: a CBT thought record, a mood and sleep tracker, a grounding card and a personal safety plan.',
    });
  }

  protected jump(e: Event, slug: string) {
    e.preventDefault();
    this.doc.getElementById(slug)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // print just this sheet; the print styles hide everything else
  protected print(slug: string) {
    if (!this.browser) return;
    const body = this.doc.body;
    const sheet = this.doc.getElementById(slug);
    body.classList.add('print-one');
    sheet?.classList.add('is-printing');
    addEventListener(
      'afterprint',
      () => {
        body.classList.remove('print-one');
        sheet?.classList.remove('is-printing');
      },
      { once: true },
    );
    print();
  }
}
