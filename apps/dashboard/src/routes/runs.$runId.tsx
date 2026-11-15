import { useQuery } from '@tanstack/react-query';
import { Link, createFileRoute } from '@tanstack/react-router';

import { formatDateTime, getRun, runQueryKeys, statusLabel } from '../api';

export const Route = createFileRoute('/runs/$runId')({
  component: RunDetail,
});

function RunDetail() {
  const { runId } = Route.useParams();
  const run = useQuery({
    queryKey: runQueryKeys.detail(runId),
    queryFn: () => getRun(runId),
    retry: false,
  });

  return (
    <>
      <p>
        <Link to="/">← Ejecuciones</Link>
      </p>
      {run.isPending && <p className="meta">Consultando ejecución…</p>}
      {run.isError && (
        <p className="error">No se pudo recuperar la ejecución: {run.error.message}</p>
      )}
      {run.isSuccess && (
        <>
          <h1>Ejecución {run.data.runId.slice(0, 8)}</h1>
          <dl className="facts">
            <dt>Identificador</dt>
            <dd>
              <code>{run.data.runId}</code>
            </dd>
            <dt>Estado</dt>
            <dd>{statusLabel(run.data.status)}</dd>
            <dt>Creada</dt>
            <dd>{formatDateTime(run.data.createdAt)}</dd>
          </dl>

          <section className="panel">
            <h2>
              {run.data.scenario.title} <span className="badge">Datos sintéticos</span>
            </h2>
            <p className="meta">{run.data.scenario.provenanceNote}</p>
            <dl className="facts">
              <dt>Cultivo</dt>
              <dd>{run.data.scenario.crop}</dd>
              <dt>Estadio</dt>
              <dd>{run.data.scenario.cropStage}</dd>
              <dt>Hallazgo buscado</dt>
              <dd>{run.data.scenario.monitoringTarget}</dd>
              <dt>Zona</dt>
              <dd>
                {run.data.scenario.zone.name} ({run.data.scenario.zone.latitude},{' '}
                {run.data.scenario.zone.longitude})
              </dd>
              <dt>Período del escenario</dt>
              <dd>
                {run.data.scenario.period.start} a {run.data.scenario.period.end}
              </dd>
            </dl>
            <h3>Parámetros representados</h3>
            <ul>
              {run.data.scenario.parameters.map((parameter) => (
                <li key={parameter.key}>
                  {parameter.label}
                  {parameter.unit ? ` (${parameter.unit})` : ''}
                  {parameter.note && <span className="meta"> — {parameter.note}</span>}
                </li>
              ))}
            </ul>
          </section>

          <section className="panel">
            <h2>Rovers representados</h2>
            <ul>
              {run.data.rovers.map((rover) => (
                <li key={rover.roverId}>
                  {rover.name} <code className="meta">{rover.roverId}</code>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
