# Backend API

The Angular app calls only these two endpoints. The base URL is `apiBaseUrl` from `src/environments/`
(default `/api`). Client code: `src/app/survey/survey-api.ts`.

## GET `{apiBaseUrl}/surveys/{id}`

Returns the survey to render.

```jsonc
{
  "id": "38427314-2910-4684-966d-5e74e6549f67",
  "json": { "title": "...", "pages": [ ... ] },   // SurveyJS survey JSON (required)
  "theme": null,                                    // SurveyJS ITheme, or null → Tripod theme
  "embeddedData": { "TripodOrderId": "2617" }       // optional; overrides URL params of the same name
}
```

Extra fields (e.g. `createdAt`, `updatedAt` from the mock) are ignored.

Errors: `404` → "Survey not found. Please check the link you were given." Other errors show the message from
`{ "error": "..." }` (mock) or `{ "detail": "..." }` (FastAPI's default), else a generic message.

## POST `{apiBaseUrl}/surveys/{id}/responses`

Body:

```json
{ "data": { "Q1": 1, "Q3": { "m_a1": 2, "m_a10": 4 } } }
```

`data` is SurveyJS `model.data` — question name → value (matrix questions → row → column value).
Any `2xx` counts as saved; the response body is ignored. Non-2xx → SurveyJS shows a retry message and keeps
the student's answers.

## Mock implementation

`server/index.ts` (Express) — data in `server/data/db.json`:

```jsonc
{
  "surveys":   [{ "id", "json", "theme", "createdAt", "updatedAt" }],
  "responses": [{ "id", "surveyId", "data", "createdAt" }]
}
```

Runs on port `3002` (`PORT` env to change). `proxy.conf.json` forwards `/api` from `ng serve` to it.

## Migrating to FastAPI

1. Implement the two endpoints above in FastAPI. Minimal shape:

   ```python
   from fastapi import FastAPI, HTTPException
   from pydantic import BaseModel

   app = FastAPI()

   class ResponseIn(BaseModel):
       data: dict

   @app.get("/api/surveys/{survey_id}")
   def get_survey(survey_id: str):
       survey = load_survey(survey_id)          # your storage
       if survey is None:
           raise HTTPException(404, "Survey not found")
       return {"id": survey_id, "json": survey.json, "theme": survey.theme}

   @app.post("/api/surveys/{survey_id}/responses", status_code=201)
   def submit(survey_id: str, body: ResponseIn):
       save_response(survey_id, body.data)
       return {"ok": True}
   ```

   To seed FastAPI with the current surveys, import `server/data/db.json` → `surveys[].json`.
2. **Dev:** point `proxy.conf.json` `target` at FastAPI (e.g. `http://localhost:8000`). If FastAPI does not
   use the `/api` prefix, add `"pathRewrite": { "^/api": "" }`.
3. **Prod:** set `apiBaseUrl` in `src/environments/environment.ts` to the FastAPI URL
   (e.g. `https://api.example.com/api`), or serve the app and API from the same origin and keep `/api`.
   Cross-origin needs FastAPI `CORSMiddleware` allowing the app's origin.
4. Remove the mock: delete `server/`, the `dev:api` and `dev` scripts (make `dev` just `ng serve`), and
   devDependencies `express`, `cors`, `tsx`, `concurrently`, `@types/express`, `@types/cors`.
   Remove the `server/data` line from `.gitignore`.
5. If auth/tokens are added later, add an `HttpInterceptor` in `app.config.ts` rather than touching the service.
