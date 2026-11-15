import type { MissionLinkState, MissionRunStatus } from '@agrover/contracts';
import { Radio, Satellite } from 'lucide-react';

import { FIELD_COPY } from '../lib/field-copy';
import { LOTE_CAMPAIGN, LOTE_CROP, LOTE_DISPLAY_NAME, LOTE_GROWTH_STAGE } from '../lib/plot';
import { missionDisplayCode } from '../lib/display-codes';
import { runStatusLabel } from '../lib/status-labels';

interface MissionTopbarProps {
  runId: string;
  status: MissionRunStatus | null;
  link: MissionLinkState | null;
  socketConnected: boolean;
  live: boolean;
}

export function MissionTopbar({
  runId,
  status,
  link,
  socketConnected,
  live,
}: MissionTopbarProps) {
  const linkDisconnected = link?.status === 'disconnected';

  return (
    <header className="mission-topbar" aria-label="Contexto de la misión">
      <div className="mission-topbar-brand">
        <Satellite className="mission-topbar-icon" aria-hidden />
        <div>
          <p className="mission-topbar-product">Agrover</p>
          <p className="mission-topbar-mission">{missionDisplayCode(runId)}</p>
        </div>
      </div>

      <dl className="mission-topbar-facts">
        <div>
          <dt>Establecimiento / lote</dt>
          <dd>{LOTE_DISPLAY_NAME}</dd>
        </div>
        <div>
          <dt>Cultivo</dt>
          <dd>
            {LOTE_CROP} · {LOTE_GROWTH_STAGE}
          </dd>
        </div>
        <div>
          <dt>Campaña</dt>
          <dd>{LOTE_CAMPAIGN}</dd>
        </div>
        <div>
          <dt>Estado</dt>
          <dd>
            <span className={`badge badge-status-${status ?? 'pending'}`}>
              {runStatusLabel(status)}
            </span>
          </dd>
        </div>
      </dl>

      <div className="mission-topbar-live">
        <span
          className={`badge${linkDisconnected ? ' badge-disconnected' : ' badge-connected'}`}
        >
          {linkDisconnected ? FIELD_COPY.linkDisconnected : FIELD_COPY.linkConnected}
        </span>
        <span className={`live-pill${live && socketConnected ? ' is-on' : ''}`}>
          <Radio aria-hidden className="live-pill-icon" />
          {live && socketConnected
            ? FIELD_COPY.live
            : socketConnected
              ? FIELD_COPY.connected
              : FIELD_COPY.reconnecting}
        </span>
      </div>
    </header>
  );
}
