import { useQuery } from '@tanstack/react-query';
import { Link, createFileRoute } from '@tanstack/react-router';

import { ApiClientError, fetchMissionRun } from '../lib/api';

export const Route = createFileRoute('/runs/$runId')({
  component: MissionRunPage,
});

function MissionRunPage() {
  const { runId } = Route.useParams();
  const runQuery = useQuery({
    queryKey: ['runs', runId],
    queryFn: () => fetchMissionRun(runId),
    retry: false,
  });

  return (
    <>
      <p className="crumb">
        <Link to="/">← Inicio</Link>
      </p>
      <h1>Ejecución de misión</h1>
      <p className="lede">
        Identidad <code>{runId}</code>. Los datos se cargan desde la API al montar y al recargar.
      </p>

      {runQuery.isPending && <p className="meta">Cargando ejecución…</p>}

      {runQuery.isError && (
        <div className="panel" role="alert">
          <p className="error" style={{ margin: 0 }}>
            {runQuery.error instanceof ApiClientError
              ? runQuery.error.message
              : 'No se pudo recuperar la ejecución.'}
          </p>
        </div>
      )}

      {runQuery.data && (
        <>
          <section className="panel" aria-labelledby="run-identity-heading">
            <h2 id="run-identity-heading">Identidad y estado</h2>
            <dl className="facts">
              <div>
                <dt>runId</dt>
                <dd>
                  <code>{runQuery.data.runId}</code>
                </dd>
              </div>
              <div>
                <dt>Estado</dt>
                <dd>
                  <span className="badge">{runQuery.data.status}</span>
                </dd>
              </div>
              <div>
                <dt>Creada</dt>
                <dd>{new Date(runQuery.data.createdAt).toLocaleString()}</dd>
              </div>
              <div>
                <dt>Actualizada</dt>
                <dd>{new Date(runQuery.data.updatedAt).toLocaleString()}</dd>
              </div>
            </dl>
          </section>

          <section className="panel" aria-labelledby="scenario-heading">
            <h2 id="scenario-heading">Escenario</h2>
            <p className="meta" style={{ marginTop: 0 }}>
              <span className="badge badge-synthetic">procedencia sintética</span>{' '}
              {runQuery.data.scenario.name} (<code>{runQuery.data.scenario.key}</code>)
            </p>
            <dl className="facts">
              <div>
                <dt>Cultivo</dt>
                <dd>{runQuery.data.scenario.crop}</dd>
              </div>
              <div>
                <dt>Estadio</dt>
                <dd>{runQuery.data.scenario.growthStage}</dd>
              </div>
              <div>
                <dt>Zona</dt>
                <dd>
                  {runQuery.data.scenario.zone.label} (
                  {runQuery.data.scenario.zone.latitude.toFixed(4)},{' '}
                  {runQuery.data.scenario.zone.longitude.toFixed(4)})
                </dd>
              </div>
              <div>
                <dt>Período</dt>
                <dd>
                  {runQuery.data.scenario.period.startDate} → {runQuery.data.scenario.period.endDate}
                </dd>
              </div>
            </dl>
            {runQuery.data.scenario.notes && (
              <p className="meta">{runQuery.data.scenario.notes}</p>
            )}
            <h3 className="subheading">Parámetros del escenario</h3>
            <ul className="list">
              {runQuery.data.scenario.parameters.map((parameter) => (
                <li key={parameter.key}>
                  <strong>{parameter.label}</strong>
                  {parameter.unit ? ` (${parameter.unit})` : ''}
                  {parameter.description ? ` — ${parameter.description}` : ''}
                </li>
              ))}
            </ul>
          </section>

          <section className="panel" aria-labelledby="rovers-heading">
            <h2 id="rovers-heading">Rovers representados</h2>
            <ul className="list">
              {runQuery.data.rovers.map((rover) => (
                <li key={rover.roverId}>
                  <strong>{rover.label}</strong> — <code>{rover.roverId}</code> — estado{' '}
                  <span className="badge">{rover.status}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
