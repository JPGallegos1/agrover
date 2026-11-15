import { useQuery } from '@tanstack/react-query';
import { Link, createFileRoute } from '@tanstack/react-router';

import { ApiClientError, fetchMissionRun } from '../lib/api';
import { useTranslation } from 'react-i18next';
import { DocumentMetadata } from '@/components/document-metadata';
import { demoCopy } from '@/lib/demo-copy';

export const Route = createFileRoute('/runs/$runId')({
  component: MissionRunPage,
});

function MissionRunPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? 'en';
  const { runId } = Route.useParams();
  const runQuery = useQuery({
    queryKey: ['runs', runId],
    queryFn: () => fetchMissionRun(runId),
    retry: false,
  });
  const copy = (value: string) => demoCopy(value, runQuery.data?.scenario.key ?? '', t);

  return (
    <>
      <DocumentMetadata surface="mission" />
      <p className="crumb">
        <Link to="/">← {t('mission.home')}</Link>
      </p>
      <h1>{t('mission.heading')}</h1>
      <p className="lede">
        {t('mission.identity')} <code>{runId}</code>. {t('mission.reload')}
      </p>

      {runQuery.isPending && (
        <p className="meta" role="status">
          {t('mission.loading')}
        </p>
      )}

      {runQuery.isError && (
        <div className="panel" role="alert">
          <p className="error" style={{ margin: 0 }}>
            {t(
              runQuery.error instanceof ApiClientError && runQuery.error.status === 404
                ? 'mission.notFound'
                : 'mission.loadFailed',
            )}
          </p>
        </div>
      )}

      {runQuery.data && (
        <>
          <section className="panel" aria-labelledby="run-identity-heading">
            <h2 id="run-identity-heading">{t('mission.identityStatus')}</h2>
            <dl className="facts">
              <div>
                <dt>runId</dt>
                <dd>
                  <code>{runQuery.data.runId}</code>
                </dd>
              </div>
              <div>
                <dt>{t('mission.status')}</dt>
                <dd>
                  <span className="badge">{t(`mission.${runQuery.data.status}`)}</span>
                </dd>
              </div>
              <div>
                <dt>{t('mission.created')}</dt>
                <dd>{new Date(runQuery.data.createdAt).toLocaleString(locale)}</dd>
              </div>
              <div>
                <dt>{t('mission.updated')}</dt>
                <dd>{new Date(runQuery.data.updatedAt).toLocaleString(locale)}</dd>
              </div>
            </dl>
          </section>

          <section className="panel" aria-labelledby="scenario-heading">
            <h2 id="scenario-heading">{t('mission.scenario')}</h2>
            <p className="meta" style={{ marginTop: 0 }}>
              <span className="badge badge-synthetic">{t('mission.synthetic')}</span>{' '}
              {copy(runQuery.data.scenario.name)} (<code>{runQuery.data.scenario.key}</code>)
            </p>
            <dl className="facts">
              <div>
                <dt>{t('mission.crop')}</dt>
                <dd>{copy(runQuery.data.scenario.crop)}</dd>
              </div>
              <div>
                <dt>{t('mission.stage')}</dt>
                <dd>{copy(runQuery.data.scenario.growthStage)}</dd>
              </div>
              <div>
                <dt>{t('mission.zone')}</dt>
                <dd>
                  {copy(runQuery.data.scenario.zone.label)} (
                  {runQuery.data.scenario.zone.latitude.toLocaleString(locale, {
                    minimumFractionDigits: 4,
                    maximumFractionDigits: 4,
                  })}
                  ;{' '}
                  {runQuery.data.scenario.zone.longitude.toLocaleString(locale, {
                    minimumFractionDigits: 4,
                    maximumFractionDigits: 4,
                  })}
                  )
                </dd>
              </div>
              <div>
                <dt>{t('mission.period')}</dt>
                <dd>
                  {runQuery.data.scenario.period.startDate} →{' '}
                  {runQuery.data.scenario.period.endDate}
                </dd>
              </div>
            </dl>
            {runQuery.data.scenario.notes && (
              <p className="meta">{copy(runQuery.data.scenario.notes)}</p>
            )}
            <h3 className="subheading">{t('mission.parameters')}</h3>
            <ul className="list">
              {runQuery.data.scenario.parameters.map((parameter) => (
                <li key={parameter.key}>
                  <strong>{copy(parameter.label)}</strong>
                  {parameter.unit ? ` (${parameter.unit})` : ''}
                  {parameter.description ? ` — ${copy(parameter.description)}` : ''}
                </li>
              ))}
            </ul>
          </section>

          <section className="panel" aria-labelledby="rovers-heading">
            <h2 id="rovers-heading">{t('mission.rovers')}</h2>
            <ul className="list">
              {runQuery.data.rovers.map((rover) => (
                <li key={rover.roverId}>
                  <strong>{rover.label}</strong> — <code>{rover.roverId}</code> —{' '}
                  {t('mission.status')}{' '}
                  <span className="badge">{t(`mission.${rover.status}`)}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
