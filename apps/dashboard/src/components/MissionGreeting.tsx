import type { MissionLinkState, MissionRunStatus } from '@agrover/contracts';

import { missionDisplayCode } from '../lib/display-codes';
import { FIELD_COPY } from '../lib/field-copy';
import type { MissionView } from '../lib/mission-views';
import { LOTE_DISPLAY_NAME } from '../lib/plot';
import { runStatusLabel } from '../lib/status-labels';
import { viewSubtitle, viewTitle } from '../lib/view-copy';

interface MissionGreetingProps {
  runId: string;
  view: MissionView;
  status: MissionRunStatus | null;
  link: MissionLinkState | null;
  live: boolean;
  socketConnected: boolean;
}

export function MissionGreeting({
  runId,
  view,
  status,
  link,
  live,
  socketConnected,
}: MissionGreetingProps) {
  const linkDisconnected = link?.status === 'disconnected';

  return (
    <header className="mission-greeting">
      <div className="mission-greeting-copy">
        <h1>{viewTitle(view)}</h1>
        <p className="mission-greeting-sub">{viewSubtitle(view, status, link)}</p>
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
