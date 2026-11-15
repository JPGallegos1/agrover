import type { EventAnalysis, MissionNotice } from '@agrover/contracts';
import { Eye, Sprout, Wrench } from 'lucide-react';
import { useState } from 'react';

import { noticeDisplayCode } from '../lib/display-codes';
import { NoticeReview } from './NoticeReview';

function recipientLabel(recipient: MissionNotice['recipient']): string {
  return recipient === 'agronomist' ? 'Agrónomo' : 'Responsable operativo';
}

function kindLabel(kind: MissionNotice['kind']): string {
  return kind === 'visible_damage_indication'
    ? 'Indicio de daño visible'
    : 'Contingencia técnica';
}

export function HallazgosPanel({
  notices,
  analyses,
  openaiConfigured,
  onRetryAnalysis,
  retryPending,
}: {
  notices: MissionNotice[];
  analyses: EventAnalysis[];
  openaiConfigured?: boolean;
  onRetryAnalysis: (noticeId: string) => void;
  retryPending?: boolean;
}) {
  const [selectedNoticeId, setSelectedNoticeId] = useState<string | null>(null);
  const selectedNotice =
    notices.find((notice) => notice.noticeId === (selectedNoticeId ?? notices[0]?.noticeId)) ??
    null;
  const selectedAnalysis = selectedNotice
    ? (analyses.find((item) => item.noticeId === selectedNotice.noticeId) ?? null)
    : null;

  return (
    <section
      id="hallazgos-contingencias"
      className="view-panel hallazgos-panel"
      aria-labelledby="notices-heading"
    >
      <div className="panel team-card">
        <div className="team-card-head">
          <span className="team-card-icon">
            <Sprout aria-hidden />
          </span>
          <div>
            <h2 id="notices-heading">Hallazgos y contingencias</h2>
            <p className="meta" style={{ margin: 0 }}>
              Supervisión por excepciones para agrónomo y responsable operativo.
            </p>
          </div>
        </div>

        {notices.length === 0 ? (
          <p className="meta">
            Todavía no hay avisos confirmados. Al avanzar el recorrido aparecerán un
            indicio de daño visible y una contingencia técnica.
          </p>
        ) : (
          <div className="team-table-wrap">
            <table className="team-table">
              <thead>
                <tr>
                  <th scope="col">Aviso</th>
                  <th scope="col">Destinatario</th>
                  <th scope="col">Rover / área</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Hora</th>
                  <th scope="col">Acción</th>
                </tr>
              </thead>
              <tbody>
                {notices.map((notice) => {
                  const active =
                    (selectedNoticeId ?? notices[0]?.noticeId) === notice.noticeId;
                  const Icon =
                    notice.kind === 'visible_damage_indication' ? Sprout : Wrench;
                  const analysis = analyses.find((item) => item.noticeId === notice.noticeId);
                  const statusTone =
                    notice.kind === 'technical_contingency'
                      ? 'danger'
                      : notice.delayedDelivery
                        ? 'warn'
                        : 'ok';
                  return (
                    <tr key={notice.noticeId} className={active ? 'is-active' : undefined}>
                      <td>
                        <div className="team-person">
                          <span className="team-avatar" aria-hidden>
                            <Icon />
                          </span>
                          <div>
                            <strong>{notice.title}</strong>
                            <p className="meta" style={{ margin: 0 }}>
                              {noticeDisplayCode(notice.noticeId, notice.recipient)} ·{' '}
                              {kindLabel(notice.kind)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`badge badge-recipient-${notice.recipient}`}>
                          {recipientLabel(notice.recipient)}
                        </span>
                      </td>
                      <td>
                        <span className="team-chip">{notice.roverLabel}</span>
                      </td>
                      <td>
                        <span className={`team-status team-status-${statusTone}`}>
                          <span className="team-status-dot" aria-hidden />
                          {analysis?.status === 'complete'
                            ? 'Analizado'
                            : analysis?.status === 'running' || analysis?.status === 'pending'
                              ? 'En análisis'
                              : notice.delayedDelivery
                                ? 'Entrega tardía'
                                : 'Pendiente de revisión'}
                        </span>
                      </td>
                      <td className="tabular-nums">
                        {new Date(notice.occurredAt).toLocaleTimeString()}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="team-action"
                          onClick={() => setSelectedNoticeId(notice.noticeId)}
                        >
                          <Eye aria-hidden />
                          Ver
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedNotice && (
        <div className="panel team-detail">
          <NoticeReview
            notice={selectedNotice}
            analysis={selectedAnalysis}
            openaiConfigured={openaiConfigured}
            onRetryAnalysis={() => onRetryAnalysis(selectedNotice.noticeId)}
            retryPending={retryPending}
          />
        </div>
      )}
    </section>
  );
}
