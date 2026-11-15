import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { switchLocale } from '@agrover/ui-foundation';
import { NativeSelect } from '@/components/ui/native-select';

export function LanguageSwitcher() {
  const id = useId();
  const { t, i18n } = useTranslation();
  return (
    <div className="language-switcher">
      <label htmlFor={id}>{t('common.language')}</label>
      <NativeSelect
        id={id}
        value={i18n.resolvedLanguage}
        onChange={(event) => void switchLocale(i18n, window, event.target.value)}
      >
        <option value="en" lang="en">
          English
        </option>
        <option value="es" lang="es">
          Español
        </option>
      </NativeSelect>
    </div>
  );
}
