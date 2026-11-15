import { useMutation } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';

import { AboutData } from '../components/AboutData';
import { ApiClientError, createMissionRun } from '../lib/api';
import { FIELD_COPY } from '../lib/field-copy';
import { LOTE_CROP, LOTE_DISPLAY_NAME, LOTE_GROWTH_STAGE } from '../lib/plot';

export const Route = createFileRoute('/')({
  component: DashboardHome,
});

function DashboardHome() {
  const navigate = useNavigate();
  const createRun = useMutation({
    mutationFn: () => createMissionRun(),
    onSuccess: (run) => {
      void navigate({ to: '/runs/$runId', params: { runId: run.runId } });
    },
  });

  return (
    <div className="home-layout">
      <section className="home-hero panel">
        <p className="home-kicker">Agrover · operaciones</p>
        <h1>{FIELD_COPY.homeTitle}</h1>
        <p className="lede">{FIELD_COPY.homeLede}</p>
        <dl className="facts home-facts">
          <div>
            <dt>Lote</dt>
            <dd>{LOTE_DISPLAY_NAME}</dd>
          </div>
          <div>
            <dt>Cultivo</dt>
            <dd>
              {LOTE_CROP} · {LOTE_GROWTH_STAGE}
            </dd>
          </div>
        </dl>
        <button
          type="button"
          className="button"
          disabled={createRun.isPending}
          onClick={() => createRun.mutate()}
        >
          {createRun.isPending ? FIELD_COPY.startingMission : FIELD_COPY.startMissionInspection}
        </button>
        {createRun.isError && (
          <p className="error" role="alert">
            {createRun.error instanceof ApiClientError
              ? createRun.error.message
              : FIELD_COPY.startFailed}
          </p>
        )}
      </section>
      <AboutData />
    </div>
  );
}
