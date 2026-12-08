// SurveyJS theme matching the Qualtrics "tripod" skin.
// Layout pieces a SurveyJS theme cannot express are in src/styles/_tripod-theme.scss.
import type { ITheme } from 'survey-core';

// Measured from the live Qualtrics page (the "tripod" skin overrides the #2f928d in the custom CSS)
export const TRIPOD_TEAL = '#009a8e';

export const tripodTheme: ITheme = {
  themeName: 'tripod',
  colorPalette: 'light',
  isPanelless: true, // questions sit directly on the white card, no inner frames
  cssVariables: {
    '--sjs-general-backcolor': '#ffffff',
    '--sjs-general-backcolor-dim': '#ffffff',
    '--sjs-general-backcolor-dim-light': '#f0f0f0',
    '--sjs-general-forecolor': '#525252',
    '--sjs-primary-backcolor': TRIPOD_TEAL,
    '--sjs-primary-backcolor-dark': '#00857a',
    '--sjs-primary-backcolor-light': 'rgba(0, 154, 142, 0.1)',
    '--sjs-primary-forecolor': '#ffffff',
    // Qualtrics asked for Montserrat but never loaded it, so students saw Arial.
    // To use Montserrat, load it (Google Fonts) and put it first in this list.
    '--sjs-font-family': 'Arial, Helvetica, sans-serif',
    '--sjs-corner-radius': '4px',
    '--sjs-base-unit': '8px',
  },
};
