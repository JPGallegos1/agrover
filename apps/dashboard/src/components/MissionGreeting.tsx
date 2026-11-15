import type { MissionLinkState, MissionRunStatus } from '@agrover/contracts';

import { missionDisplayCode } from '../lib/display-codes';
import { FIELD_COPY } from '../lib/field-copy';
import { LOTE_DISPLAY_NAME } from '../lib/plot';
import { runStatusLabel } from '../lib/status-labels';

interface MissionGreetingProps {
  runId: string;
  status: MissionRunStatus | null;
  link: MissionLinkState | null;
  live: boolean;
  socketConnected: boolean;
}

function subtitleFor(
  status: MissionRunStatus | null,
  link: MissionLinkState | null,
): string {
  if (link?.status === 'disconnected') {
    return 'Hay un corte de enlace. Revisá la última ubicación conocida.';
  }
  if (status === 'running') {
    return 'El recorrido del lote está en curso. Este es el resumen de hoy.';
  }
  if (status === 'completed') {
    return 'El rendimiento del lote es estable. Este es el resumen de hoy.';
  }
  if (status === 'paused') {
    return 'La misión está en pausa. Este es el resumen de hoy.';
  }
  return 'La misión está lista para iniciar. Este es el resumen de hoy.';
}

export function MissionGreeting({
  runId,
  status,
  link,
  live,
  socketConnected,
}: MissionGreetingProps) {
  const linkDisconnected = link?.status === 'disconnected';

  return (
    <header className="mission-greeting">
      <div className="mission-greeting-copy">
        <h1>Hola,</h1>
        <p className="mission-greeting-sub">{subtitleFor(status, link)}</p>
      </div>

      <aside className="mission-org-card" aria-label="Organización">
        <div className="mission-org-avatar" aria-hidden>
          A
        </div>
        <div>
          <p className="mission-org-name">Agrover · Operaciones</p>
          <p className="mission-org-meta">
            {missionDisplayCode(runId)} · {LOTE_DISPLAY_NAME}
          </p>
          <p className="mission-org-status">
            <span className={`badge badge-status-${status ?? 'pending'}`}>
              {runStatusLabel(status)}
            </span>{' '}
            <span
              className={`badge${linkDisconnected ? ' badge-disconnected' : ' badge-connected'}`}
            >
              {linkDisconnected ? FIELD_COPY.linkDisconnected : FIELD_COPY.linkConnected}
            </span>
            {live && socketConnected ? (
              <>
                {' '}
                <span className="live-pill is-on">{FIELD_COPY.live}</span>
              </>
            ) : null}
          </p>
        </div>
      </aside>
    </header>
  );
}
