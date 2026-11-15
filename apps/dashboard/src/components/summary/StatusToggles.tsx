import type { MissionLinkState, MissionRunStatus } from '@agrover/contracts';

import { runStatusLabel } from '../../lib/status-labels';

interface StatusTogglesProps {
  status: MissionRunStatus | null;
  link: MissionLinkState | null;
}

export function StatusToggles({ status, link }: StatusTogglesProps) {
  const linkOn = link?.status !== 'disconnected';
  const missionOn = status === 'running' || status === 'completed';

  return (
    <section className="status-toggles" aria-label="Estado operativo">
      <article className="status-toggle-card">
        <div>
          <p className="status-toggle-label">Enlace de flota</p>
          <p className="status-toggle-value">{linkOn ? 'Activo' : 'Corte'}</p>
        </div>
        <span
          className={`status-switch${linkOn ? ' is-on' : ''}`}
          role="status"
          aria-label={linkOn ? 'Enlace activo' : 'Enlace cortado'}
        >
          <span className="status-switch-knob" />
        </span>
      </article>
      <article className="status-toggle-card">
        <div>
          <p className="status-toggle-label">Misión</p>
          <p className="status-toggle-value">{runStatusLabel(status)}</p>
        </div>
        <span
          className={`status-switch${missionOn ? ' is-on' : ''}`}
          role="status"
          aria-label={runStatusLabel(status)}
        >
          <span className="status-switch-knob" />
        </span>
      </article>
    </section>
  );
}
