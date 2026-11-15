import { describe, expect, it, vi } from 'vitest';
import {
  createUiI18n,
  detectLocale,
  en,
  es,
  localeStorageKey,
  normalizeLocale,
  switchLocale,
  withLocale,
  type LocaleEnvironment,
} from './index';

describe('locale preferences', () => {
  it.each([
    ['es-AR', 'es'],
    ['es_ES', 'es'],
    [' EN-us ', 'en'],
    ['en', 'en'],
    ['fr-FR', undefined],
    ['', undefined],
    [null, undefined],
    [undefined, undefined],
  ])('normalizes %s to %s', (input, expected) => {
    expect(normalizeLocale(input)).toBe(expected);
  });

  it('uses URL, then stored choice, then the first supported browser language', () => {
    const environment: LocaleEnvironment = {
      location: { search: '?lang=es-MX' },
      localStorage: { getItem: () => 'en-GB', setItem: vi.fn() },
      navigator: { languages: ['de-DE', 'es-AR'], language: 'en-US' },
    };
    expect(detectLocale(environment)).toBe('es');
    expect(detectLocale({ ...environment, location: { search: '?lang=fr' } })).toBe('en');
    expect(detectLocale({ ...environment, location: undefined, localStorage: undefined })).toBe(
      'es',
    );
  });

  it('ignores invalid storage and falls back to English for unsupported browsers', () => {
    expect(
      detectLocale({
        localStorage: { getItem: () => 'invalid', setItem: vi.fn() },
        navigator: { languages: ['fr-FR'], language: 'de-DE' },
      }),
    ).toBe('en');
    expect(detectLocale({})).toBe('en');
    expect(detectLocale({ navigator: { language: 'es-CL' } })).toBe('es');
  });

  it('survives a storage getter that throws, including during switching', async () => {
    const environment: LocaleEnvironment = {
      get localStorage(): Storage {
        throw new Error('Access denied');
      },
      navigator: { languages: ['es-AR'] },
    };
    const instance = createUiI18n(environment);
    expect(instance.resolvedLanguage).toBe('es');
    await switchLocale(instance, environment, 'en-US');
    expect(instance.t('common.language')).toBe('Language');
  });

  it('switches immediately when reads or writes are blocked', async () => {
    const environment = {
      localStorage: {
        getItem() {
          throw new Error('Read blocked');
        },
        setItem() {
          throw new Error('Quota exceeded');
        },
      },
    };
    const instance = createUiI18n(environment);
    await expect(switchLocale(instance, environment, 'es')).resolves.toBeUndefined();
    expect(instance.resolvedLanguage).toBe('es');
  });

  it('persists only valid switches and restores the preference in a new instance', async () => {
    const values = new Map<string, string>();
    const environment = {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => {
          values.set(key, value);
        },
      },
    };
    const instance = createUiI18n(environment);
    await switchLocale(instance, environment, 'es-AR');
    expect(values.get(localeStorageKey)).toBe('es');
    expect(createUiI18n(environment).resolvedLanguage).toBe('es');
    await switchLocale(instance, environment, 'fr');
    expect(instance.resolvedLanguage).toBe('es');
    expect(values.get(localeStorageKey)).toBe('es');
  });

  it('adopts a propagated choice and updates it after a later switch', async () => {
    const setItem = vi.fn();
    const replaceState = vi.fn();
    const environment = {
      location: {
        search: '?lang=es&tab=health',
        href: 'https://dash.agrover.ar/?lang=es&tab=health#status',
      },
      localStorage: { getItem: () => 'en', setItem },
      history: { replaceState },
    };
    const instance = createUiI18n(environment);
    expect(setItem).toHaveBeenCalledWith(localeStorageKey, 'es');
    await switchLocale(instance, environment, 'en');
    expect(replaceState).toHaveBeenCalledWith(
      null,
      '',
      'https://dash.agrover.ar/?lang=en&tab=health#status',
    );
  });

  it('uses English resource fallback if a caller requests an unsupported language', async () => {
    const instance = createUiI18n({});
    await instance.changeLanguage('fr');
    expect(instance.t('site.heading')).toBe(en.site.heading);
  });

  it('propagates locale only in an explicit frontend navigation URL', () => {
    expect(withLocale('https://dash.agrover.ar/?tab=health#status', 'es')).toBe(
      'https://dash.agrover.ar/?tab=health&lang=es#status',
    );
    expect(() => withLocale('javascript:alert(1)', 'en')).toThrow();
  });
});

function flatten(value: object, prefix = ''): Record<string, string> {
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, message]) => {
      const path = prefix ? `${prefix}.${key}` : key;
      return typeof message === 'string'
        ? [[path, message]]
        : Object.entries(flatten(message, path));
    }),
  );
}

describe('catalog contract', () => {
  it('has identical nonempty leaf keys and interpolation placeholders in both languages', () => {
    const english = flatten(en);
    const spanish = flatten(es);
    expect(Object.keys(spanish).sort()).toEqual(Object.keys(english).sort());
    for (const [key, message] of Object.entries(english)) {
      expect(spanish[key]?.trim(), key).toBeTruthy();
      expect(spanish[key]?.match(/\{\{[^}]+\}\}/g) ?? [], key).toEqual(
        message.match(/\{\{[^}]+\}\}/g) ?? [],
      );
    }
  });

  it('interpolates endpoint identifiers without translating them', () => {
    const instance = createUiI18n({ navigator: { language: 'es' } });
    expect(instance.t('mission.introduction', { endpoint: 'https://api.agrover.ar' })).toContain(
      'https://api.agrover.ar',
    );
  });
});
