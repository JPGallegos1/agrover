import { createUiI18n } from '@agrover/ui-foundation';
import { initReactI18next } from 'react-i18next';

// Resources are bundled and initialized synchronously before the first render.
export const i18n = createUiI18n(window, [initReactI18next]);
