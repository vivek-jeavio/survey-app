// survey-audio.ts — read-aloud audio per question and per language (Qualtrics "Voc-enabled").
// Tested with survey-core 3.2.7.
import { Action, Serializer, type PageModel, type Question, type SurveyModel } from 'survey-core';

/**
 * Registers the custom question properties used by the converted Qualtrics surveys.
 * Safe to call more than once. Must run before any Model is created.
 */
export function registerSurveyProperties(): void {
  if (!Serializer.findProperty('question', 'audioUrl')) {
    Serializer.addProperty('question', {
      name: 'audioUrl:file',
      displayName: 'Read-aloud audio (mp3)',
      isLocalizable: true, // one clip per language: { default: "...", es: "..." }
      category: 'audio',
      categoryIndex: 1,
    });
  }
  if (!Serializer.findProperty('question', 'exportLabel')) {
    Serializer.addProperty('question', {
      name: 'exportLabel',
      displayName: 'Export label',
      category: 'audio',
    });
  }
  if (!Serializer.findProperty('question', 'requestResponse')) {
    Serializer.addProperty('question', {
      name: 'requestResponse:boolean',
      displayName: 'Request response (soft prompt)',
      category: 'validation',
    });
  }
}

// Run on import, so importing this module anywhere is enough.
registerSurveyProperties();

const LABELS: Record<string, string> = { default: 'Listen', es: 'Escuchar' };

export interface AudioPlayerOptions {
  /**
   * "inline" (default): the browser's audio player under the question title, like Qualtrics.
   * "button": a compact "Listen" / "Escuchar" button in the title bar.
   */
  mode?: 'inline' | 'button';
}

/** Shows the read-aloud clip (audioUrl) for each question, in the survey's current language. */
export function attachAudioPlayer(survey: SurveyModel, opts: AudioPlayerOptions = {}): void {
  if (opts.mode === 'button') return attachListenButton(survey);

  const players = new Map<string, { el: HTMLAudioElement; question: Question }>();
  const ariaLabel = () =>
    survey.locale === 'es' ? 'Escuchar la pregunta' : 'Listen to the question';
  const pauseAll = (except?: HTMLAudioElement) =>
    players.forEach(({ el }) => el !== except && !el.paused && el.pause());

  survey.onAfterRenderQuestion.add((_, options) => {
    const question = options.question;
    const url = question.getLocalizableStringText('audioUrl');
    options.htmlElement.querySelectorAll(':scope .sjs-audio').forEach((n) => n.remove());
    if (!url) return;
    const el = document.createElement('audio');
    el.className = 'sjs-audio';
    el.controls = true;
    el.preload = 'metadata';
    el.src = url;
    el.setAttribute('aria-label', ariaLabel());
    el.addEventListener('play', () => pauseAll(el)); // only one clip at a time
    const header = options.htmlElement.querySelector('.sd-question__header');
    if (header) header.insertAdjacentElement('afterend', el);
    else options.htmlElement.prepend(el);
    players.set(question.name, { el, question });
  });

  // Language switch: point every player at the clip for the new language
  survey.onLocaleChangedEvent.add(() =>
    players.forEach(({ el, question }) => {
      el.setAttribute('aria-label', ariaLabel());
      const url = question.getLocalizableStringText('audioUrl');
      if (url && el.getAttribute('src') !== url) {
        el.pause();
        el.src = url;
      }
    }),
  );
  survey.onCurrentPageChanged.add(() => pauseAll());
  survey.onComplete.add(() => pauseAll());
}

function attachListenButton(survey: SurveyModel): void {
  let player: HTMLAudioElement | null = null;
  const actions = new Set<Action>();
  const label = () => LABELS[survey.locale] ?? LABELS['default'];
  const stop = () => player?.pause();

  survey.onGetQuestionTitleActions.add((_, options) => {
    const question = options.question;
    if (!question.getLocalizableStringText('audioUrl')) return;
    const action = new Action({
      id: 'listen-audio',
      title: label(),
      showTitle: true,
      action: () => {
        // Read the URL at click time so the clip follows the current language
        const url = question.getLocalizableStringText('audioUrl');
        stop();
        player = new Audio(url);
        player.play().catch((err) => console.warn('Audio failed to play:', url, err));
      },
    });
    actions.add(action);
    options.actions.push(action);
  });

  survey.onLocaleChangedEvent.add(() => actions.forEach((a) => (a.title = label())));
  survey.onCurrentPageChanged.add(stop);
  survey.onComplete.add(stop);
}

/**
 * Qualtrics "Request response": warn once when a question is skipped, then let the respondent continue.
 * Checked when leaving a page forward and when completing the survey (the last page).
 */
export function attachRequestResponse(survey: SurveyModel): void {
  const prompted = new Set<string>();

  /** Returns the warning to show, or undefined to let the respondent go on. */
  const check = (page: PageModel | null | undefined, button: string): string | undefined => {
    if (!page) return undefined;
    // Hidden questions (visibleIf) are always empty; the respondent cannot answer them.
    const missing = page.questions.filter(
      (q) =>
        q.isVisible &&
        q.getPropertyValue('requestResponse') &&
        q.isEmpty() &&
        !prompted.has(q.name),
    );
    if (!missing.length) return undefined;
    missing.forEach((q) => prompted.add(q.name));
    return survey.locale === 'es'
      ? `No has respondido esta pregunta. Haz clic en ${button} otra vez para continuar sin responder.`
      : `This question has not been answered. Click ${button} again to continue without answering.`;
  };

  survey.onCurrentPageChanging.add((_, options) => {
    if (!options.isGoingForward) return;
    const message = check(options.oldCurrentPage, survey.pageNextText);
    if (message) {
      options.allow = false;
      options.message = message;
    }
  });
  survey.onCompleting.add((sender, options) => {
    const message = check(sender.currentPage, sender.completeText);
    if (message) {
      options.allow = false;
      options.message = message;
    }
  });
}
