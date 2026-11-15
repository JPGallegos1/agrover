import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router';

import { apiBase, createRun, formatDateTime, listRuns, runQueryKeys, statusLabel } from '../api';

export const Route = createFileRoute('/')({
  component: DashboardHome,
});

function DashboardHome() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const runs = useQuery({ queryKey: runQueryKeys.all, queryFn: listRuns, retry: false });
  const create = useMutation({
    mutationFn: () => createRun(),
    onSuccess: async (run) => {
      queryClient.setQueryData(runQueryKeys.detail(run.runId), run);
      await queryClient.invalidateQueries({ queryKey: runQueryKeys.all, exact: true });
      await navigate({ to: '/runs/$runId', params: { runId: run.runId } });
    },
  });

  return (
    <>
      <h1>Ejecuciones de misión</h1>
      <p className="lede">
        Cada ejecución reproduce el escenario de demostración con registros propios, sin mezclarlos
        con ejecuciones anteriores.
      </p>

      <div className="actions">
        <button type="button" onClick={() => create.mutate()} disabled={create.isPending}>
          {create.isPending ? 'Creando…' : 'Crear ejecución'}
        </button>
        {create.isError && (
          <p className="error">No se pudo crear la ejecución: {create.error.message}</p>
        )}
      </div>

      <section className="panel">
        <h2>Ejecuciones recientes</h2>
        {runs.isPending && <p className="meta">Consultando…</p>}
        {runs.isError && (
          <p className="error">
            No se pudo consultar la API ({apiBase}): {runs.error.message}
          </p>
        )}
        {runs.isSuccess && runs.data.runs.length === 0 && (
          <p className="meta">Todavía no hay ejecuciones registradas.</p>
        )}
        {runs.isSuccess && runs.data.runs.length > 0 && (
          <ul className="run-list">
            {runs.data.runs.map((run) => (
              <li key={run.runId}>
                <Link to="/runs/$runId" params={{ runId: run.runId }}>
                  <code>{run.runId.slice(0, 8)}</code>
                </Link>
                <span className="meta">
                  {statusLabel(run.status)} · {formatDateTime(run.createdAt)} · {run.scenarioKey}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
