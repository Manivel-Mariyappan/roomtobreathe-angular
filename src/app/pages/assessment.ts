import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import {
  FormArray,
  FormBuilder,
  FormControl,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NgSelectComponent } from '@ng-select/ng-select';
import { CONCERNS } from '../data/content';
import { DataStore } from '../core/data-store';
import { FormService } from '../core/form.service';
import { SeoService } from '../core/seo.service';
import { Icon } from '../shared/icon';
import { CrisisBox, PageHero } from '../shared/sections';

const STEP_FIELDS = [
  ['firstName', 'lastName', 'email', 'who'],
  ['whatBringsYou', 'duration'],
  ['selfHarm'],
  ['consent'],
];
const STRESS = ['', 'Very low', 'Low', 'Moderate', 'High', 'Extremely high'];

@Component({
  selector: 'app-assessment',
  imports: [ReactiveFormsModule, RouterLink, NgSelectComponent, Icon, CrisisBox, PageHero],
  templateUrl: './assessment.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssessmentPage {
  protected readonly concernNames = [...CONCERNS.map((c) => c.name), 'Something else'];
  protected readonly times = [
    'Weekday mornings',
    'Weekday afternoons',
    'Weekday evenings',
    'Weekends',
  ];
  protected readonly whoOptions = [
    'Myself',
    'Me and my partner',
    'My child or teenager',
    'A family member',
  ];
  protected readonly impactOptions = ['Not much', 'Somewhat', 'Quite a lot', 'Very much'];
  protected readonly priorOptions = [
    'No, this is my first time',
    'Yes, in the past',
    'Yes, currently',
  ];
  // asked of everyone, the way a clinician would at intake
  protected readonly riskOptions = ['No', 'Sometimes', 'Often', "I'd rather not say"];
  protected readonly selfHarm = signal('');
  protected readonly atRisk = computed(() => ['Sometimes', 'Often'].includes(this.selfHarm()));
  protected readonly durations = [
    'Less than a month',
    '1 to 6 months',
    '6 to 12 months',
    'More than a year',
    'On and off for a long time',
  ];
  protected readonly step = signal(0);
  protected readonly status = signal<{ type: 'success' | 'error'; text: string } | null>(null);
  protected readonly sending = signal(false);
  protected readonly stress = signal(3);
  protected readonly stressLabel = computed(() => `${this.stress()} — ${STRESS[this.stress()]}`);

  private readonly fb = inject(FormBuilder);
  private readonly forms = inject(FormService);
  private readonly store = inject(DataStore);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly form = this.fb.nonNullable.group({
    firstName: ['', Validators.required],
    lastName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phone: [''],
    who: ['', Validators.required],
    concerns: this.fb.array(
      this.concernNames.map(() => new FormControl(false, { nonNullable: true })),
    ),
    whatBringsYou: ['', Validators.required],
    // null rather than '' so the dropdown shows its placeholder
    duration: new FormControl<string | null>(null, Validators.required),
    stressLevel: [3],
    dailyImpact: [''],
    selfHarm: ['', Validators.required],
    previousTherapy: [''],
    times: this.fb.array(this.times.map(() => new FormControl(false, { nonNullable: true }))),
    anythingElse: [''],
    consent: [false, Validators.requiredTrue],
    _gotcha: [''],
  });

  get concernsArray() {
    return this.form.controls.concerns as FormArray<FormControl<boolean>>;
  }
  get timesArray() {
    return this.form.controls.times as FormArray<FormControl<boolean>>;
  }

  constructor() {
    inject(SeoService).set({
      path: 'take-an-assessment/',
      title: 'Take an Assessment',
      crumbs: [['Take an assessment', 'take-an-assessment/']],
      description:
        'A short, private reflection to help you find your starting point for online therapy with Room to Breathe.',
    });
  }

  protected invalid(name: keyof typeof this.form.controls) {
    const c = this.form.controls[name];
    return c.invalid && c.touched;
  }

  protected recommendation() {
    const v = this.form.getRawValue();
    const chosen = this.concernNames
      .filter((_, i) => v.concerns[i])
      .join(' ')
      .toLowerCase();
    if (chosen.includes('relationship') && v.who.includes('partner'))
      return {
        slug: 'couple-therapy',
        name: 'Couple Therapy',
        why: 'You mentioned relationship concerns and would like your partner involved.',
      };
    if (v.who.includes('child'))
      return {
        slug: 'individual-therapy',
        name: 'Individual Therapy',
        why: 'Sessions can involve your child and you as a parent or caregiver.',
      };
    if (v.duration === 'Less than a month' && v.stressLevel <= 2)
      return {
        slug: 'quick-clarity-connect',
        name: 'Quick Clarity Connect',
        why: 'A shorter, focused session may be a gentle place to begin.',
      };
    return {
      slug: 'individual-therapy',
      name: 'Individual Therapy',
      why: 'A one-to-one space tailored to what you shared.',
    };
  }

  protected next() {
    const fields = STEP_FIELDS[this.step()] as (keyof typeof this.form.controls)[];
    fields.forEach((f) => this.form.controls[f].markAsTouched());
    if (fields.some((f) => this.form.controls[f].invalid)) return;
    this.go(this.step() + 1);
  }

  protected go(n: number) {
    this.step.set(n);
    if (this.browser)
      requestAnimationFrame(() => {
        const el = this.host.nativeElement as HTMLElement;
        el.querySelector('.wizard')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        (el.querySelector('.wizard-step h2') as HTMLElement | null)?.focus({ preventScroll: true });
      });
  }

  protected async submit() {
    this.form.controls.consent.markAsTouched();
    if (this.form.invalid) return;
    this.sending.set(true);
    const v = this.form.getRawValue();
    const name = `${v.firstName.trim()} ${v.lastName.trim()}`;
    const suggested = this.recommendation().name;
    try {
      // keep a copy in the admin so the front desk sees it, flagged if there's a safety concern
      let saved = false;
      if (!v._gotcha) {
        try {
          await this.store.createEnquiry({
            name,
            email: v.email.trim(),
            phone: v.phone.trim(),
            subject: `Assessment: ${suggested}`,
            message: [
              `For: ${v.who}`,
              `Concerns: ${this.concernNames.filter((_, i) => v.concerns[i]).join(', ') || 'not chosen'}`,
              `What brings them here: ${v.whatBringsYou.trim()}`,
              `How long: ${v.duration}`,
              `Stress: ${v.stressLevel} of 5 (${STRESS[v.stressLevel]})`,
              `Daily life affected: ${v.dailyImpact || 'not answered'}`,
              `Thoughts of self-harm (last 2 weeks): ${v.selfHarm}`,
              `Therapy before: ${v.previousTherapy || 'not answered'}`,
              `Good times: ${this.times.filter((_, i) => v.times[i]).join(', ') || 'any'}`,
              v.anythingElse.trim() ? `Anything else: ${v.anythingElse.trim()}` : '',
            ]
              .filter(Boolean)
              .join('\n'),
            replyBy: v.phone.trim() ? 'Phone' : 'Email',
            channel: 'website',
            safety: this.atRisk(),
          });
          saved = true;
        } catch {
          /* store unavailable; the email copy below still goes */
        }
      }
      const payload = {
        first_name: v.firstName,
        last_name: v.lastName,
        email: v.email,
        phone: v.phone,
        session_for: v.who,
        concerns: this.concernNames.filter((_, i) => v.concerns[i]),
        what_brings_you_here: v.whatBringsYou,
        duration: v.duration,
        stress_level: `${v.stressLevel} (${STRESS[v.stressLevel]})`,
        daily_impact: v.dailyImpact,
        self_harm_thoughts: v.selfHarm,
        previous_therapy: v.previousTherapy,
        preferred_times: this.times.filter((_, i) => v.times[i]),
        anything_else: v.anythingElse,
        suggested_service: suggested,
        _gotcha: v._gotcha,
      };
      // mail app only if nothing else could take the answers
      const via =
        this.forms.hasEndpoint || !saved
          ? await this.forms.submit(`Assessment: ${name}`, payload)
          : 'sent';
      const thanks =
        via === 'sent'
          ? 'Thank you for sharing this. We will be in touch soon to arrange your first session.'
          : 'Your email app should now open with your responses ready to send to us.';
      this.status.set({
        type: 'success',
        text: this.atRisk()
          ? `${thanks} If at any point you feel unsafe, please don't wait for us: call Tele-MANAS on 14416 (free, 24×7) or 112.`
          : thanks,
      });
    } catch {
      this.status.set({
        type: 'error',
        text: 'We could not send your responses. Please email us directly.',
      });
    } finally {
      this.sending.set(false);
    }
  }
}
