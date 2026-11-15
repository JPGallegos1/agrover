import { useMutation } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';

import { apiBase, createMissionRun } from '../lib/api';
import { useTranslation } from 'react-i18next';
import { DocumentMetadata } from '@/components/document-metadata';

export const Route = createFileRoute('/')({
  component: DashboardHome,
});

function DashboardHome() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const createRun = useMutation({
    mutationFn: () => createMissionRun(),
    onSuccess: (run) => {
      void navigate({ to: '/runs/$runId', params: { runId: run.runId } });
    },
  });

  return (
    <>
      <DocumentMetadata surface="dashboard" />
      <h1>{t('dashboard.heading')}</h1>
      <p className="lede">{t('mission.introduction', { endpoint: apiBase })}</p>

      <section className="panel" aria-labelledby="start-run-heading">
        <h2 id="start-run-heading">{t('mission.newRun')}</h2>
        <p className="meta">{t('mission.newDescription')}</p>
        <button
          type="button"
          className="button"
          disabled={createRun.isPending}
          onClick={() => createRun.mutate()}
        >
          {createRun.isPending ? t('mission.creating') : t('mission.create')}
        </button>
        {createRun.isError && (
          <p className="error" role="alert">
            {t('mission.createFailed')}
          </p>
        )}
      </section>
    </>
  );
}
