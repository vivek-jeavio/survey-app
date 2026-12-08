# Testing

There is no unit-test framework configured. Verify changes like this:

## 1. Build

```bash
npm run build                                # production (budgets enforced)
npx ng build --configuration development     # faster
```

## 2. Manual check in the browser

```bash
npm run dev
```

Open a link printed by the API, then check:

| Check | Expected |
|---|---|
| `/surveys/<id>` | Tripod header, survey, Next button; no app toolbar/menus |
| `?lang=es` | Spanish text; picker shows Español |
| Picker → English | Text switches; `lang` removed from URL |
| `?TripodOrderId=<value>` | Questions with `{TripodOrderId}` conditions show/hide accordingly |
| Skip a "request response" question, click Next | Warning once; Next again continues |
| Answer some questions, reload | Same page and answers restored |
| Finish survey | Thank-you page; new entry at end of `server/data/db.json` → `responses`; no extra buttons |
| `/surveys/<id>/fill?x=1` | Redirects to `/surveys/<id>?x=1` |
| `/surveys/bad-id` | "Survey not found. Please check the link you were given." |
| `/` | "This survey link is not valid…" |
| Narrow window (< 560px) | Mobile layout, no horizontal scroll |
| `?lang=fr` (any unsupported code) | English; picker shows only English / Español |

Clear saved progress between runs with DevTools → Application → Local Storage, or
`localStorage.clear()` in the console.

## 3. Automated browser smoke test (optional)

A headless check can be done with `playwright-core` + the installed Chrome without adding anything to this
project — install it in a separate folder:

```bash
mkdir -p /tmp/survey-e2e && cd /tmp/survey-e2e && npm init -y && npm i playwright-core
```

Script outline (`test.mjs`): launch `chromium.launch({ executablePath: '/usr/bin/google-chrome' })`, open the
survey link, wait for `.sd-root-modern`, for each page pick the first `.sd-selectbase__label` per question and
the first `.sd-item__control` per matrix row (`tr.sd-table__row`), click
`.sd-navigation__next-btn` / `.sd-navigation__complete-btn` until `.sd-completedpage` appears, then confirm a
new response in `server/data/db.json`.

Test submissions are written to the mock DB — remove them afterwards if needed.

If a real test setup is wanted later, Angular 22 supports Vitest via `ng test` (`@angular/build:unit-test`).
