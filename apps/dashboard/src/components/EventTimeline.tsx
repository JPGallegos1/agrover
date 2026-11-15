import type { MissionNotice, MissionObservation } from '@agrover/contracts';
import { Clock3 } from 'lucide-react';
import { useMemo } from 'react';

import { noticeDisplayCode } from '../lib/display-codes';

interface EventTimelineProps {
  observations: MissionObservation[];
  notices: MissionNotice[];
}

type TimelineEvent =
  | { kind: 'observation'; at: number; observation: MissionObservation }
  | { kind: 'notice'; at: number; notice: MissionNotice };

export function EventTimeline({ observations, notices }: EventTimelineProps) {
  const events = useMemo(() => {
    const items: TimelineEvent[] = [
      ...observations.map(
        (observation): TimelineEvent => ({
          kind: 'observation',
          at: new Date(observation.receivedAt).getTime(),
          observation,
        }),
      ),
      ...notices.map(
        (notice): TimelineEvent => ({
          kind: 'notice',
          at: new Date(notice.createdAt).getTime(),
          notice,
        }),
      ),
    ];
    items.sort((a, b) => b.at - a.at);
    return items.slice(0, 24);
  }, [observations, notices]);

  return (
    <section className="panel team-card" aria-labelledby="timeline-heading">
      <div className="team-card-head">
        <span className="team-card-icon">
          <Clock3 aria-hidden />
        </span>
        <div>
          <h2 id="timeline-heading">Línea de tiempo</h2>
          <p className="meta" style={{ margin: 0 }}>
            Capturas confirmadas y avisos recientes
          </p>
        </div>
      </div>
      {events.length === 0 ? (
        <p className="meta" style={{ marginTop: 0 }}>
          Todavía no hay eventos confirmados.
        </p>
      ) : (
        <ol className="event-timeline">
          {events.map((event) => {
            if (event.kind === 'notice') {
              return (
                <li key={`n-${event.notice.noticeId}`}>
                  <time dateTime={event.notice.createdAt}>
                    {new Date(event.notice.createdAt).toLocaleTimeString()}
                  </time>
                  <span className={`badge badge-recipient-${event.notice.recipient}`}>
                    {noticeDisplayCode(event.notice.noticeId, event.notice.recipient)}
                  </span>{' '}
                  <strong>{event.notice.title}</strong>
                  <span className="meta"> · {event.notice.roverLabel}</span>
                </li>
              );
            }
            return (
              <li key={`o-${event.observation.observationId}`}>
                <time dateTime={event.observation.receivedAt}>
                  {new Date(event.observation.receivedAt).toLocaleTimeString()}
                </time>
                <span className="meta">
                  Captura #{event.observation.sequence} ·{' '}
                  {event.observation.payload.roverLabel} · batería{' '}
                  <span className="tabular-nums">
                    {event.observation.payload.batteryPercent}%
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
