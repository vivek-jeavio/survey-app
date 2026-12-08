# Survey links

## Format

```
https://<host>/surveys/<surveyId>?lang=<code>&<Variable>=<value>&...
```

Example: `http://localhost:4200/surveys/38427314-2910-4684-966d-5e74e6549f67?lang=es&TripodOrderId=2617`

| Part | Required | Meaning |
|---|---|---|
| `<surveyId>` | yes | Survey to load: `GET {apiBaseUrl}/surveys/<surveyId>` |
| `lang` | no | Starting language. Default `en`. The student can change it with the picker; the URL updates |
| anything else | no | Set as a SurveyJS variable (Qualtrics "embedded data") for display logic |

Legacy links `/surveys/<surveyId>/fill?...` redirect to the format above, keeping the query string.
Any other path (including `/`) shows "This survey link is not valid".

## Embedded data / variables

Converted Qualtrics surveys use variables in conditions, for example:

```json
{ "visibleIf": "{TripodOrderId} anyof ['2617', '2618']" }
{ "visibleIf": "{gender_item} = 'Male'" }
```

- `TripodOrderId` normally comes from the link.
- `gender_item` is usually an answer inside the survey, not a URL param.
- If the API returns `embeddedData`, those values win over the URL (so a backend can lock them).
- Values from the URL are strings.

**Note:** variables are currently **not** sent with the response — see [open-questions.md](open-questions.md).

## Languages

Supported: **English (`en`, default) and Spanish (`es`)** only.

- `?lang=es` starts in Spanish; any other or unknown value (e.g. `?lang=fr`) falls back to English.
- Survey JSON holds translations as `{ "default": "...", "es": "..." }`. The picker shows English / Español
  when the survey has Spanish text, and is hidden otherwise.
- Some converted surveys (the 7Cs Focused ones) also contain fil, pt-br, ko, zh-cn, zh-tw, ar, uk, fr, ja
  translations. The app ignores them.
- SurveyJS built-in strings (Next, Complete, validation errors) come from the `survey-core/i18n/spanish` import.
- `en` maps to the SurveyJS default locale (`""`).
- Audio (`audioUrl`) is localizable; the player switches clip with the language.
- To add a language later: add it to `LANGUAGES` in `src/app/survey/survey-runner.ts` and import its
  `survey-core/i18n/<name>` file (plus RTL handling if needed).

## Saved progress

Answers, current page and language are stored in `localStorage` key `survey-progress-<surveyId>` and restored
on reload. Removed after a successful submit. Note this is per browser + survey, not per student: two students
sharing one browser and one survey link would share progress (see [open-questions.md](open-questions.md)).

## Available surveys (mock DB)

Running `npm run dev` prints a link for each survey in `server/data/db.json`. Currently:
EE / HS / MD / UE × V18 Standard / 7Cs Focused (8 surveys, "Voc-enabled"; EE ones have read-aloud audio).
