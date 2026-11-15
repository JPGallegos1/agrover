import {
  createUiI18n,
  switchLocale,
  syncDocument,
  withLocale,
  normalizeLocale,
  type LocaleEnvironment,
} from '@agrover/ui-foundation';

export function mountLanding(document: Document, environment: LocaleEnvironment) {
  const instance = createUiI18n(environment);
  const surface = document.body.dataset.page === 'notFound' ? 'notFound' : 'landing';
  const select = document.querySelector<HTMLSelectElement>('#language');
  const render = () => {
    syncDocument(instance, document, surface);
    for (const element of document.querySelectorAll<HTMLElement>('[data-i18n]')) {
      // Text-only translations: never inject HTML supplied by messages or records.
      element.textContent = instance.t(element.dataset.i18n ?? '');
    }
    for (const element of document.querySelectorAll<HTMLElement>('[data-i18n-label]')) {
      element.setAttribute('aria-label', instance.t(element.dataset.i18nLabel ?? ''));
    }
    for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-dashboard-link]')) {
      link.href = withLocale(link.href, normalizeLocale(instance.resolvedLanguage) ?? 'en');
    }
    if (select) select.value = instance.resolvedLanguage ?? 'en';
    document
      .querySelector<HTMLAnchorElement>('[data-home]')
      ?.setAttribute('href', `/?lang=${instance.resolvedLanguage ?? 'en'}`);
  };
  const change = () => void switchLocale(instance, environment, select?.value ?? '');
  select?.addEventListener('change', change);
  instance.on('languageChanged', render);
  document.addEventListener('agrover:content-ready', render);
  render();
  // The inert no-JS page keeps useful English content without a broken control.
  document.querySelector<HTMLElement>('[data-language-switcher]')?.removeAttribute('hidden');
  return {
    instance,
    dispose() {
      select?.removeEventListener('change', change);
      instance.off('languageChanged', render);
      document.removeEventListener('agrover:content-ready', render);
    },
  };
}
