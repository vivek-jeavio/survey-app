# Survey App (Angular)

Student-facing survey renderer. It opens one survey from the URL and lets the student fill it in.
There is no survey designer or results page in this app.

## Run

```bash
npm install
npm run dev     # mock API on :3002 + Angular on http://localhost:4200 (/api is proxied)
npm run build   # production build -> dist/survey-app
```

The mock API prints a link for every survey in `server/data/db.json` when it starts.

## Survey link

```
/surveys/<surveyId>?lang=es&TripodOrderId=2617&...
```

| Part | Meaning |
|---|---|
| `<surveyId>` | Survey to load (`GET {apiBaseUrl}/surveys/<surveyId>`) |
| `lang` | Optional start language: `en` (default) or `es`; anything else falls back to English. The student can switch with the picker. |
| any other query parameter | Passed to the survey as a variable (Qualtrics-style embedded data) for display logic |

Old links of the form `/surveys/<surveyId>/fill?...` redirect to the new form.
Answers in progress are kept in `localStorage` so a reload doesn't lose them.

## Backend

The app needs two endpoints (see `src/app/survey/survey-api.ts`):

| Method | Path | Body / result |
|---|---|---|
| GET | `{apiBaseUrl}/surveys/{id}` | `{ id, json, theme, embeddedData? }` — `json` is SurveyJS JSON |
| POST | `{apiBaseUrl}/surveys/{id}/responses` | body `{ data }`, any 2xx = saved |

For now `server/index.ts` is a small Express mock that serves these from `server/data/db.json`.
To switch to the FastAPI backend:

- **Development:** change the `target` in `proxy.conf.json` to the FastAPI server (e.g. `http://localhost:8000`).
- **Production:** set `apiBaseUrl` in `src/environments/environment.ts` (e.g. `https://api.example.com/api`);
  FastAPI must then allow the app's origin via CORS.
- Then delete `server/` and the `dev:api` script, and drop `express`, `cors`, `tsx`, `concurrently`,
  `@types/express`, `@types/cors` from `package.json`.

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

The custom question properties (`audioUrl`, `exportLabel`, `requestResponse`) register when
`survey/survey-audio.ts` is imported; the runner imports it.

## More documentation

- [CLAUDE.md](CLAUDE.md) — project overview and conventions (also read by Claude Code)
- [docs/architecture.md](docs/architecture.md) · [docs/survey-links.md](docs/survey-links.md) ·
  [docs/backend-api.md](docs/backend-api.md) · [docs/testing.md](docs/testing.md) ·
  [docs/open-questions.md](docs/open-questions.md)
