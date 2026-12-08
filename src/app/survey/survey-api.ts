import { HttpClient } from '@angular/common/http';
import { inject, Injectable, InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';

/** Base URL of the survey backend, e.g. '/api' (set from src/environments). */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL');

export interface SurveyRecord {
  id: string;
  /** SurveyJS survey JSON. */
  json: Record<string, unknown>;
  /** SurveyJS theme; null means the default Tripod theme. */
  theme: Record<string, unknown> | null;
  /** Optional values for display logic (e.g. TripodOrderId). URL query parameters fill in the rest. */
  embeddedData?: Record<string, unknown>;
}

/**
 * Backend contract the app relies on (mock: server/index.ts, later: FastAPI):
 *   GET  {base}/surveys/{id}            -> SurveyRecord
 *   POST {base}/surveys/{id}/responses  body { data } -> 201
 * Errors may return { error: "..." } (mock) or { detail: "..." } (FastAPI).
 */
@Injectable({ providedIn: 'root' })
export class SurveyApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL).replace(/\/$/, '')}/surveys`;

  getSurvey(id: string): Observable<SurveyRecord> {
    return this.http.get<SurveyRecord>(`${this.base}/${encodeURIComponent(id)}`);
  }

  submitResponse(id: string, data: object): Observable<unknown> {
    return this.http.post(`${this.base}/${encodeURIComponent(id)}/responses`, { data });
  }
}

/** Readable message for an HttpClient error while loading a survey. */
export function loadErrorMessage(err: unknown): string {
  const e = err as {
    error?: { error?: string; detail?: unknown };
    message?: string;
    status?: number;
  };
  if (e?.status === 404) return 'Survey not found. Please check the link you were given.';
  const detail = e?.error?.detail;
  return (
    e?.error?.error ??
    (typeof detail === 'string' ? detail : undefined) ??
    (e?.status ? `Could not load the survey (${e.status}).` : 'Could not load the survey.')
  );
}
