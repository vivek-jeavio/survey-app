import { Routes } from '@angular/router';

// The app only renders surveys for students. Link format:
//   /surveys/<surveyId>?lang=es&TripodOrderId=2617&...
// Every query parameter except `lang` is passed to the survey as a variable (embedded data).
export const routes: Routes = [
  {
    path: 'surveys/:id',
    loadComponent: () => import('./survey/survey-runner').then((m) => m.SurveyRunner),
    title: 'Survey',
  },
  // Old links (/surveys/<id>/fill) keep working; query parameters are kept.
  { path: 'surveys/:id/fill', redirectTo: 'surveys/:id' },
  {
    path: '**',
    loadComponent: () => import('./not-found/not-found').then((m) => m.NotFound),
    title: 'Survey',
  },
];
