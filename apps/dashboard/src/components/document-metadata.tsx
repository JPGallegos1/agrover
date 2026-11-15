import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { syncDocument, type Surface } from '@agrover/ui-foundation';

export function DocumentMetadata({ surface }: { surface: Surface }) {
  const { i18n } = useTranslation();
  useEffect(() => {
    syncDocument(i18n, document, surface);
  }, [i18n, i18n.resolvedLanguage, surface]);
  return null;
}
