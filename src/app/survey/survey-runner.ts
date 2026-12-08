import { DOCUMENT } from '@angular/common';
import { Component, computed, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { Model, type CompleteEvent, type ITheme } from 'survey-core';
import { SurveyModule } from 'survey-angular-ui';
// Button texts and error messages (Next, Complete, "Please answer...") for every language in the
// converted surveys. English is built in.
import 'survey-core/i18n/spanish';
// import 'survey-core/i18n/portuguese-br';
// import 'survey-core/i18n/simplified-chinese'; // Mandarin (Qualtrics "MAN"/"ZH-S")
// import 'survey-core/i18n/traditional-chinese'; // Cantonese (Qualtrics "CAN")
// import 'survey-core/i18n/philippines'; // Tagalog/Filipino, locale code "fil"
// import 'survey-core/i18n/arabic';
// import 'survey-core/i18n/korean';
// import 'survey-core/i18n/ukrainian';
// import 'survey-core/i18n/french';
// import 'survey-core/i18n/japanese';
// import 'survey-core/i18n/haitian-creole'; // in the 7Cs Focused NoDem surveys
import { loadErrorMessage, SurveyApi } from './survey-api';
import { attachAudioPlayer, attachRequestResponse } from './survey-audio';
import { tripodTheme } from './tripod-theme';

const progressKey = (id: string) => `survey-progress-${id}`;
/**
 * Languages the app supports, with their names shown in the picker (each in its own language).
 * This covers every language in the converted Qualtrics surveys; the picker only lists the ones a
 * given survey actually has. Remove an entry to stop offering that language.
 */
const LANGUAGES = {
  en: 'English',
  es: 'Español',
  // 'pt-br': 'Português (Brasil)',
  // 'zh-cn': '中文（简体）',
  // 'zh-tw': '中文（繁體）',
  // fil: 'Filipino',
  // ar: 'العربية',
  // ko: '한국어',
  // uk: 'Українська',
  // fr: 'Français',
  // ja: '日本語',
  // ht: 'Kreyòl ayisyen',
} as const;
type Language = keyof typeof LANGUAGES;

/** Right-to-left languages: the card is mirrored for these. */
const RTL: ReadonlySet<string> = new Set(['ar']);

/** Texts this component shows itself (SurveyJS translates its own buttons). Other languages: English. */
const TEXTS = {
  en: {
    retry: 'Try again',
    submitError: 'Could not submit your response. Check your connection and try again.',
  },
  es: {
    retry: 'Intentar de nuevo',
    submitError: 'No se pudo enviar tu respuesta. Revisa tu conexión y vuelve a intentarlo.',
  },
} as const;

/** Returns a supported language code, or 'en' for anything else (missing, "xx", typos...). */
function toLanguage(code: string | null | undefined): Language {
  return code && Object.hasOwn(LANGUAGES, code) ? (code as Language) : 'en';
}

@Component({
  selector: 'app-survey-runner',
  imports: [SurveyModule],
  templateUrl: './survey-runner.html',
})
export class SurveyRunner {
  /** Bound from the :id route parameter. */
  readonly id = input.required<string>();

  private readonly api = inject(SurveyApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private loadSub?: Subscription;
  private submitSub?: Subscription;
  /** Set while a completed survey could not be submitted; retrySubmit() sends it again. */
  private pendingSubmit: { data: object; options: CompleteEvent } | null = null;

  protected readonly languages = LANGUAGES;

  protected readonly model = signal<Model | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly completed = signal(false);
  /** True when submitting failed; shows the "Try again" button. */
  protected readonly submitFailed = signal(false);
  /** e.g. /surveys/1?lang=es */
  protected readonly locale = signal<Language>(
    toLanguage(this.route.snapshot.queryParamMap.get('lang')),
  );
  /** Supported languages this survey has, e.g. ['en', 'es']; the picker shows when there are two. */
  protected readonly locales = signal<Language[]>([]);
  /** 'rtl' for Arabic, so the card reads right to left. */
  protected readonly dir = computed(() => (RTL.has(this.locale()) ? 'rtl' : 'ltr'));
  /** Retry button and submit-error texts in the current language. */
  protected readonly text = computed(() => TEXTS[this.locale() as keyof typeof TEXTS] ?? TEXTS.en);

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.loadSub?.unsubscribe();
      this.submitSub?.unsubscribe();
      this.document.documentElement.lang = 'en';
    });

    // (Re)load whenever the :id route parameter changes, also if the router reuses this component
    effect(() => {
      const id = this.id();
      untracked(() => this.loadSurvey(id));
    });

    // Apply the chosen language ("en" is the survey default, stored as "")
    effect(() => {
      const locale = this.locale();
      this.document.documentElement.lang = locale; // screen readers pronounce the right language
      const model = this.model();
      if (!model) return;
      model.locale = locale === 'en' ? '' : locale;
      if (model.state === 'completed' || !Object.keys(model.data).length) return;
      this.saveProgress(model, locale); // remember the language if the page is reloaded
    });
  }

  /** Loads the survey and builds the SurveyJS model. */
  private loadSurvey(id: string): void {
    const query = this.route.snapshot.queryParamMap;
    this.loadSub?.unsubscribe();
    this.submitSub?.unsubscribe();
    this.pendingSubmit = null;
    this.model.set(null);
    this.error.set(null);
    this.completed.set(false);
    this.submitFailed.set(false);
    this.loadSub = this.api.getSurvey(id).subscribe({
      next: (record) => {
        const m = new Model(record.json);
        // A theme sent by the backend wins; otherwise use the Tripod look
        m.applyTheme((record.theme as ITheme | null) ?? tripodTheme);
        attachAudioPlayer(m); // audio player under each question (use { mode: "button" } for a Listen button)

        // Embedded data used by display logic (e.g. TripodOrderId hides questions for some orders).
        // Like Qualtrics links, values can come from the URL: /surveys/1?TripodOrderId=2617
        // When the login/roster API exists, set them from its response instead.
        const embedded = record.embeddedData ?? {};
        Object.entries(embedded).forEach(([k, v]) => m.setVariable(k, v));
        query.keys.forEach((key) => {
          if (key !== 'lang' && !Object.hasOwn(embedded, key)) m.setVariable(key, query.get(key));
        });
        attachRequestResponse(m); // Qualtrics soft prompt (Q2)

        // Restore in-progress answers for this survey
        try {
          const saved = localStorage.getItem(progressKey(id));
          if (saved) {
            const { data, currentPageNo, locale: savedLocale } = JSON.parse(saved);
            m.data = data;
            if (currentPageNo) m.currentPageNo = currentPageNo;
            if (savedLocale && !query.get('lang')) this.locale.set(toLanguage(savedLocale));
          }
        } catch {
          /* ignore corrupt storage */
        }

        const save = (s: Model) => this.saveProgress(s, s.locale || 'en');
        m.onValueChanged.add(save);
        m.onCurrentPageChanged.add(save);

        m.onComplete.add((sender, options) => this.submit(id, sender.data, options));

        // Offer the supported languages this survey has; anything else falls back to English
        const used = m.getUsedLocales();
        this.locales.set(
          (Object.keys(LANGUAGES) as Language[]).filter((l) => l === 'en' || used.includes(l)),
        );
        if (!this.locales().includes(this.locale())) this.locale.set('en');
        this.completed.set(false);
        this.model.set(m);
      },
      error: (e) => this.error.set(loadErrorMessage(e)),
    });
  }

  /** Sends the answers. On failure the answers are kept so the student can try again. */
  private submit(id: string, data: object, options: CompleteEvent): void {
    this.pendingSubmit = { data, options };
    this.submitFailed.set(false);
    options.showSaveInProgress();
    this.submitSub?.unsubscribe();
    this.submitSub = this.api.submitResponse(id, data).subscribe({
      next: () => {
        this.pendingSubmit = null;
        localStorage.removeItem(progressKey(id));
        options.showSaveSuccess();
        this.completed.set(true);
      },
      error: () => {
        options.showSaveError(this.text().submitError);
        this.submitFailed.set(true);
      },
    });
  }

  protected retrySubmit(): void {
    if (this.pendingSubmit) {
      this.submit(this.id(), this.pendingSubmit.data, this.pendingSubmit.options);
    }
  }

  protected changeLanguage(code: string): void {
    const lang = toLanguage(code);
    this.locale.set(lang);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { lang: lang === 'en' ? null : lang },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private saveProgress(m: Model, locale: string): void {
    try {
      localStorage.setItem(
        progressKey(this.id()),
        JSON.stringify({ data: m.data, currentPageNo: m.currentPageNo, locale }),
      );
    } catch {
      /* storage full or blocked: progress just isn't kept */
    }
  }
}
