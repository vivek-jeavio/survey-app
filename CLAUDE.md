# CLAUDE.md

Guidance for Claude Code (and humans) working in this repository.

## What this app is

A **student-facing survey renderer** built with Angular 22 + SurveyJS (`survey-core` / `survey-angular-ui` 3.2.7).
A student opens a link like `/surveys/<surveyId>?lang=es&TripodOrderId=2617`, fills in the survey, and the
answers are POSTed to the backend. Surveys are converted Qualtrics "Tripod" surveys (EE / HS / MD / UE, V18),
rendered with a Qualtrics-like "tripod" look.

**Out of scope on purpose:** survey designer (Survey Creator), survey list, results/reporting, auth UI.
Do not re-add `survey-creator-*` packages or authoring pages; authoring happens elsewhere.

## Commands

```bash
npm install
npm run dev        # mock API (:3002) + ng serve (:4200), /api proxied — prints a link per survey
npm start          # Angular only (needs an API behind /api)
npm run build      # production build -> dist/survey-app
npx ng build --configuration development   # quick type/template check
```

There is no unit-test setup (no Karma/Vitest). Verify changes with `npm run build` and by opening a survey
link in a browser — see [docs/testing.md](docs/testing.md).

## Layout

```
public/                       static files, served from the site root as-is
  favicon.svg
  images/                     tripod-logo.png, tripod-header-bg.png
src/
  index.html  main.ts
  styles.scss                 global styles; @use's styles/_tripod-theme.scss
  styles/_tripod-theme.scss   Tripod skin for SurveyJS (scoped to .tripod-page)
  environments/               apiBaseUrl per build (dev file swapped in via fileReplacements)
  app/
    app.ts  app.config.ts  app.routes.ts
    survey/                   the survey feature
      survey-runner.ts/.html  fill page — all survey runtime behaviour lives here
      survey-api.ts           HTTP client, API_BASE_URL token, backend contract (doc comment)
      survey-audio.ts         registers custom question props; read-aloud audio; soft prompt
      tripod-theme.ts         SurveyJS theme object (pairs with styles/_tripod-theme.scss)
    not-found/                "This survey link is not valid" page
server/                       TEMPORARY Express mock API over server/data/db.json (→ FastAPI)
docs/                         detailed docs (below)
```

Structure follows the Angular style guide (angular.dev/style-guide): folders by feature, not by type
(no `components/`, `services/`, `pages/`), and CLI v20+ file naming — `survey-runner.ts` / class `SurveyRunner`,
no `.component` / `.service` suffixes. New features get their own folder under `src/app/`.

## Key conventions / gotchas

- **Custom question properties** (`audioUrl`, `exportLabel`, `requestResponse`) are registered as a side effect
  of importing `survey/survey-audio.ts`. It must be imported before any `new Model(...)`; the runner does this.
  Without it, SurveyJS silently drops those properties from the JSON.
- **Embedded data:** every URL query param except `lang` becomes a survey variable (`model.setVariable`).
  Survey JSON uses them in `visibleIf` (e.g. `{TripodOrderId} anyof [...]`). Values from the API's
  `embeddedData` take precedence over the URL.
- **Languages: English and Spanish only.** `LANGUAGES` in the runner is the single list. `lang` query param
  → `model.locale` (`en` = SurveyJS default locale `""`); any other value falls back to English. Survey JSON
  still contains other translations (fil, pt-br, ko, zh-cn, zh-tw, ar, uk, fr, ja) from Qualtrics — they are
  ignored, not shown in the picker. Only `survey-core/i18n/spanish` is imported; no RTL support.
- **Progress** is saved in `localStorage` under `survey-progress-<surveyId>` and removed after a successful submit.
- **Theme:** a `theme` on the survey record wins; otherwise `tripodTheme`. Tripod CSS is global but scoped to
  `.tripod-page`, so keep new styles under that class.
- Components are standalone, use signals, `input()` for route params (`withComponentInputBinding`), and the
  new control flow (`@if`, `@for`). Keep it that way. Prettier config is in `.prettierrc`.
- The runner page is lazy-loaded so `survey-core` (~2.5 MB raw) is not in the initial bundle.
- **No hard-coded external URLs** (CDNs, Qualtrics, etc.) in code, templates or CSS. Static branding is bundled:
  all images go in `public/images/` — from templates as `src="images/<file>"`, from styles as
  `url("/images/<file>")`. Backend URLs come only from `src/environments/`.
- Global styles live in `src/styles/` as SCSS partials `@use`d by `src/styles.scss`; `angular.json` lists only
  `survey-core.min.css` and `src/styles.scss`. Code is formatted with Prettier (`npx prettier --write "src/**/*"`).
- **Survey content assets** (read-aloud audio `audioUrl`) are data, not code. They still point at Qualtrics in
  the survey JSON; moving them to our own S3 bucket is planned — don't hard-code a replacement in the app.

## Backend

The app depends on exactly two endpoints — see [docs/backend-api.md](docs/backend-api.md):
`GET {apiBaseUrl}/surveys/{id}` and `POST {apiBaseUrl}/surveys/{id}/responses`.
Switching to FastAPI = change `proxy.conf.json` target (dev) / `src/environments/environment.ts` (prod),
then delete `server/` and its devDependencies. Don't add features to the mock that FastAPI won't have.

## More docs

- [docs/architecture.md](docs/architecture.md) — runtime flow, components, bundle
- [docs/survey-links.md](docs/survey-links.md) — URL format, embedded data, languages
- [docs/backend-api.md](docs/backend-api.md) — API contract, data shapes, FastAPI migration
- [docs/testing.md](docs/testing.md) — how to verify changes
- [docs/open-questions.md](docs/open-questions.md) — decisions still pending
