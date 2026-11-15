import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { en, es, localeStorageKey } from '@agrover/ui-foundation';
import { mountLanding } from './localize';

let mounted: ReturnType<typeof mountLanding> | undefined;

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-US']);
});
afterEach(() => {
  mounted?.dispose();
  vi.restoreAllMocks();
});

function load(page: 'index' | '404') {
  const html = readFileSync(`public/${page}.html`, 'utf8');
  document.open();
  document.write(html);
  document.close();
}

describe.each(['index', '404'] as const)('static %s page', (page) => {
  it('ships readable English HTML and hides its switch without JavaScript', () => {
    load(page);
    expect(document.documentElement.lang).toBe('en');
    expect(document.querySelector('[data-language-switcher]')?.hasAttribute('hidden')).toBe(true);
    expect(document.querySelector('h1')?.textContent?.trim().replace(/\s+/g, ' ')).toBe(
      page === 'index' ? en.site.heading : en.common.notFound,
    );
    if (page === '404') expect(document.querySelector('a')?.getAttribute('href')).toBe('/');
  });

  it('detects a regional Spanish browser, translates all marked copy and metadata', () => {
    load(page);
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['es-AR']);
    mounted = mountLanding(document, window);
    expect(document.documentElement.lang).toBe('es');
    expect(document.title).toBe(page === 'index' ? es.landing.title : es.notFound.title);
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
      page === 'index' ? es.landing.description : es.notFound.description,
    );
    for (const element of document.querySelectorAll<HTMLElement>('[data-i18n]')) {
      expect(element.textContent).toBe(mounted.instance.t(element.dataset.i18n!));
    }
    for (const element of document.querySelectorAll<HTMLElement>('[data-i18n-label]')) {
      expect(element.getAttribute('aria-label')).toBe(
        mounted.instance.t(element.dataset.i18nLabel!),
      );
    }
    for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-dashboard-link]')) {
      expect(new URL(link.href).searchParams.get('lang')).toBe('es');
    }
    expect(document.querySelector('label')?.textContent).toBe('Idioma');
    expect(document.querySelector('[data-language-switcher]')?.hasAttribute('hidden')).toBe(false);
    if (page === '404') expect(document.querySelector('a')?.getAttribute('href')).toBe('/?lang=es');
  });

  it('switches through the labeled native control and persists across a remount', async () => {
    load(page);
    mounted = mountLanding(document, window);
    const select = document.querySelector<HTMLSelectElement>('#language')!;
    expect(document.querySelector('label')?.htmlFor).toBe(select.id);
    select.value = 'es';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => expect(localStorage.getItem(localeStorageKey)).toBe('es'));
    expect(document.documentElement.lang).toBe('es');
    mounted.dispose();
    load(page);
    mounted = mountLanding(document, window);
    expect(document.querySelector<HTMLSelectElement>('select')?.value).toBe('es');
    select.value = 'en';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(document.documentElement.lang).toBe('es'); // disposed controls do not mutate the page
  });

  it('keeps switching usable when the storage getter throws', async () => {
    load(page);
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('Blocked');
    });
    mounted = mountLanding(document, window);
    const select = document.querySelector<HTMLSelectElement>('select')!;
    select.value = 'es';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => expect(document.documentElement.lang).toBe('es'));
    expect(document.querySelector('h1')?.textContent).toBe(
      page === 'index' ? es.site.heading : es.common.notFound,
    );
  });
});
