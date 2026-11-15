import { createInstance, type i18n, type Module } from 'i18next';
import { resources } from './messages';

export { en, es, resources } from './messages';
export const locales = ['en', 'es'] as const;
export type Locale = (typeof locales)[number];
export const localeStorageKey = 'agrover.locale';

export function normalizeLocale(value: string | null | undefined): Locale | undefined {
  const language = value?.trim().toLowerCase().split(/[-_]/)[0];
  return language === 'en' || language === 'es' ? language : undefined;
}

// Access the storage object inside the try: even the browser getter can throw.
export interface LocaleEnvironment {
  readonly localStorage?: Pick<Storage, 'getItem' | 'setItem'>;
  readonly navigator?: { readonly languages?: readonly string[]; readonly language?: string };
  readonly location?: { readonly search: string; readonly href?: string };
  readonly history?: Pick<History, 'replaceState'> & Partial<Pick<History, 'state'>>;
}

export function detectLocale(environment: LocaleEnvironment): Locale {
  // An explicit URL preference supports navigation between different origins.
  const fromUrl = normalizeLocale(new URLSearchParams(environment.location?.search).get('lang'));
  if (fromUrl) return fromUrl;
  try {
    const stored = normalizeLocale(environment.localStorage?.getItem(localeStorageKey));
    if (stored) return stored;
  } catch {
    // Storage is optional (private browsing, sandboxed pages, browser policies).
  }
  for (const language of environment.navigator?.languages ?? []) {
    const locale = normalizeLocale(language);
    if (locale) return locale;
  }
  return normalizeLocale(environment.navigator?.language) ?? 'en';
}

export function persistLocale(environment: LocaleEnvironment, locale: Locale): void {
  try {
    environment.localStorage?.setItem(localeStorageKey, locale);
  } catch {
    // Switching still works for this page when persistence is unavailable.
  }
}

export function createUiI18n(
  environment: LocaleEnvironment,
  plugins: readonly Module[] = [],
): i18n {
  const instance = createInstance();
  for (const plugin of plugins) instance.use(plugin);
  const locale = detectLocale(environment);
  if (normalizeLocale(new URLSearchParams(environment.location?.search).get('lang'))) {
    persistLocale(environment, locale);
  }
  void instance.init({
    resources,
    lng: locale,
    fallbackLng: 'en',
    supportedLngs: [...locales],
    load: 'languageOnly',
    initImmediate: false,
    showSupportNotice: false,
    interpolation: { escapeValue: false },
  });
  return instance;
}

export async function switchLocale(
  instance: i18n,
  environment: LocaleEnvironment,
  value: string,
): Promise<void> {
  const locale = normalizeLocale(value);
  if (!locale) return;
  await instance.changeLanguage(locale);
  persistLocale(environment, locale);
  // A propagated preference must not override a later switch on reload.
  try {
    if (environment.location?.href) {
      const url = new URL(environment.location.href);
      if (url.searchParams.has('lang')) {
        url.searchParams.set('lang', locale);
        environment.history?.replaceState(environment.history.state ?? null, '', url.href);
      }
    }
  } catch {
    // History can also be restricted; the active locale still changes.
  }
}

export type Surface = 'landing' | 'dashboard' | 'notFound' | 'mission';

export function syncDocument(instance: i18n, document: Document, surface: Surface): void {
  document.documentElement.lang = normalizeLocale(instance.resolvedLanguage) ?? 'en';
  document.title = instance.t(`${surface}.title`);
  for (const selector of ['meta[name="description"]', 'meta[property="og:description"]']) {
    document.querySelector(selector)?.setAttribute('content', instance.t(`${surface}.description`));
  }
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', document.title);
  document
    .querySelector('meta[property="og:locale"]')
    ?.setAttribute('content', document.documentElement.lang === 'es' ? 'es_AR' : 'en_US');
}

// Call only on frontend navigation links, never API URLs or canonical record links.
export function withLocale(url: string, locale: Locale): string {
  const destination = new URL(url);
  if (destination.protocol !== 'https:' && destination.protocol !== 'http:') {
    throw new Error('Locale navigation requires an HTTP(S) URL');
  }
  destination.searchParams.set('lang', locale);
  return destination.href;
}
