# Architecture

## Overview

```
Browser: /surveys/<id>?lang=es&TripodOrderId=2617
   │
   ▼
Angular router ──► SurveyRunner (lazy chunk, includes survey-core)
                      │  GET {apiBaseUrl}/surveys/<id>
                      ▼
                   Backend (now: server/index.ts mock · later: FastAPI)
                      │  SurveyRecord { id, json, theme, embeddedData? }
                      ▼
                   new Model(json) → theme → audio → variables → saved progress
                      │  student fills in, clicks Complete
                      ▼
                   POST {apiBaseUrl}/surveys/<id>/responses  { data }
                      ▼
                   SurveyJS "completedHtml" (thank-you page)
```

## Bootstrapping

- `src/main.ts` bootstraps the standalone `App` (`src/app/app.ts`, just `<router-outlet />`).
- `src/app/app.config.ts` provides the router (with component input binding), `HttpClient` (fetch backend) and
  `API_BASE_URL` from `src/environments/environment*.ts`.
- `angular.json` swaps `environment.ts` → `environment.development.ts` for the `development` configuration
  (used by `ng serve`). Dev server proxies `/api` per `proxy.conf.json`.

## Routes (`src/app/app.routes.ts`)

| Path | Result |
|---|---|
| `surveys/:id` | `SurveyRunner` (lazy) |
| `surveys/:id/fill` | Redirect to `surveys/:id` (legacy links; query params kept) |
| `**` (incl. `/`) | `NotFound` — "This survey link is not valid" |

## SurveyRunner — load sequence

`src/app/survey/survey-runner.ts`, `loadSurvey()`:

1. `api.getSurvey(id)`; on error show `errorMessage(e)` (404 → "Survey not found…").
2. `new Model(record.json)` — custom properties are already registered (import of `survey-audio.ts`).
3. `applyTheme(record.theme ?? tripodTheme)`.
4. `attachAudioPlayer(model)` — inline `<audio>` under each question with `audioUrl` (localizable per language).
5. Variables: `record.embeddedData` first, then every URL query param except `lang` not already set.
6. `attachRequestResponse(model)` — Qualtrics "request response" soft prompt (warn once on skipped question).
7. Restore progress from `localStorage['survey-progress-<id>']` (data, page number, locale).
8. Save progress on every value change / page change.
9. `onComplete` → POST response → on success clear saved progress and show the thank-you page;
   on failure SurveyJS shows "Could not submit your response. Please retry."
10. `locales` = supported languages (`en`, `es`) the survey has → picker shown when Spanish exists.

A signal `effect` keeps `model.locale` in sync with the selected language; the picker also updates `?lang=` in
the URL (`replaceUrl`, so Back isn't polluted).

## SurveyJS customizations

| File | What |
|---|---|
| `src/app/survey/survey-audio.ts` | `registerSurveyProperties()` (runs on import): `audioUrl` (localizable file), `exportLabel`, `requestResponse` (boolean). `attachAudioPlayer` (inline or "Listen" button mode), `attachRequestResponse` |
| `src/app/survey/tripod-theme.ts` | `ITheme` with Tripod teal `#009a8e`, panelless, Arial |
| `src/styles/_tripod-theme.scss` | Layout SurveyJS themes can't express: header banner, card, language picker, big row-choice buttons, matrix tables, nav buttons, mobile tweaks. All selectors scoped to `.tripod-page` |

## Styles

`angular.json` → `styles`: `survey-core.min.css`, then `src/styles.scss`, which `@use`s
`src/styles/_tripod-theme.scss` and adds minimal page styles (body background, `.page`, `.error`).

## Static assets

All static assets live in `public/` (copied to the build output as-is); nothing is loaded from third-party hosts.

| Asset | Location | Referenced from |
|---|---|---|
| Tripod logo | `public/images/tripod-logo.png` | `survey-runner.html`, `src="images/tripod-logo.png"` |
| Header banner | `public/images/tripod-header-bg.png` | `_tripod-theme.scss`, `url("/images/tripod-header-bg.png")` |
| Favicon | `public/favicon.svg` | `src/index.html` |

Survey audio (`audioUrl` in survey JSON) is content, not a static asset; it currently points at Qualtrics and is
planned to move to S3 (see [open-questions.md](open-questions.md)).

## Bundle

Initial bundle is ~120 kB transferred; the runner chunk (with `survey-core` + i18n) is ~440 kB transferred.
Budgets are in `angular.json` (initial: warn 1.5 MB, error 2 MB).

## Mock API (`server/`)

`server/index.ts` (Express 5, run with `tsx`) loads `server/data/db.json` (seeded from
`server/sample-survey.ts` if missing) and implements only the two endpoints in
[backend-api.md](backend-api.md). Writes are atomic (temp file + rename). `server/data` is git-ignored.
On startup it prints a fill link for every survey.
