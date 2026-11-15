import { useMutation } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { LayoutDashboard, Settings } from 'lucide-react';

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
    <div className="ops-shell">
      <aside className="app-sidebar" aria-label="Navegación principal">
        <div className="app-sidebar-brand" title="Agrover">
          <span className="app-sidebar-logo" aria-hidden>
            A
          </span>
        </div>
        <nav className="app-sidebar-nav">
          <ul className="app-sidebar-list">
            <li>
              <button
                type="button"
                className="app-sidebar-btn is-active"
                aria-label="Resumen"
                title="Resumen"
              >
                <LayoutDashboard aria-hidden className="app-sidebar-icon" />
              </button>
            </li>
          </ul>
        </nav>
        <div className="app-sidebar-footer">
          <button
            type="button"
            className="app-sidebar-btn"
            aria-label="Configuración"
            title="Configuración"
            disabled
          >
            <Settings aria-hidden className="app-sidebar-icon" />
          </button>
        </div>
      </aside>

      <div className="ops-main home-layout">
        <header className="mission-greeting">
          <div className="mission-greeting-copy">
            <h1>Hola,</h1>
            <p className="mission-greeting-sub">
              Supervisión de misiones de inspección con flota T.A.T.U. y asistencia de
              RoVertito.
            </p>
          </div>
          <aside className="mission-org-card" aria-label="Organización">
            <div className="mission-org-avatar" aria-hidden>
              A
            </div>
            <div>
              <p className="mission-org-name">Agrover · Operaciones</p>
              <p className="mission-org-meta">{LOTE_DISPLAY_NAME}</p>
            </div>
          </aside>
        </header>

        <section className="panel home-hero">
          <p className="home-kicker">Operaciones de campo</p>
          <h2 style={{ marginTop: 0 }}>{FIELD_COPY.homeTitle}</h2>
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
    </div>
  );
}
