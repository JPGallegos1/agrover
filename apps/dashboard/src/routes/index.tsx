import { useMutation } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';

import { ApiClientError, apiBase, createMissionRun } from '../lib/api';

export const Route = createFileRoute('/')({
  component: DashboardHome,
});

function DashboardHome() {
  const navigate = useNavigate();
  const createRun = useMutation({
    mutationFn: () => createMissionRun({ scenarioKey: 'demo-default' }),
    onSuccess: (run) => {
      void navigate({ to: '/runs/$runId', params: { runId: run.runId } });
    },
  });

  return (
    <>
      <h1>Dashboard</h1>
      <p className="lede">
        Supervisión de ejecuciones de misión simulada. La fuente de verdad es la API (
        <code>{apiBase}</code>); recargar recupera el estado desde el servidor.
      </p>

      <section className="panel" aria-labelledby="start-run-heading">
        <h2 id="start-run-heading">Nueva ejecución</h2>
        <p className="meta">
          Crea una ejecución del escenario de demostración (datos sintéticos, visión multicultivo).
          Desde la ficha de la ejecución podés iniciar el recorrido simulado y ver mediciones en vivo.
        </p>
        <button
          type="button"
          className="button"
          disabled={createRun.isPending}
          onClick={() => createRun.mutate()}
        >
          {createRun.isPending ? 'Creando…' : 'Crear ejecución de demostración'}
        </button>
        {createRun.isError && (
          <p className="error" role="alert">
            {createRun.error instanceof ApiClientError
              ? createRun.error.message
              : 'No se pudo crear la ejecución. ¿Está la API en marcha?'}
          </p>
        )}
      </section>
    </>
  );
}
