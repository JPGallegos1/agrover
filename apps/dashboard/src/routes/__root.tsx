import { Link, Outlet, createRootRouteWithContext } from '@tanstack/react-router';
import type { QueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/components/language-switcher';
import { DocumentMetadata } from '@/components/document-metadata';

export interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  notFoundComponent: NotFound,
});

function RootLayout() {
  return (
    <main className="page">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <p className="brand">Agrover</p>
        <LanguageSwitcher />
      </header>
      <Outlet />
    </main>
  );
}

function NotFound() {
  const { t } = useTranslation();
  return (
    <>
      <DocumentMetadata surface="notFound" />
      <h1>{t('common.notFound')}</h1>
      <p className="lede">
        <Link to="/">{t('common.returnHome')}</Link>
      </p>
    </>
  );
}
