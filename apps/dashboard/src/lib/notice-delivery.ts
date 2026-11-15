import type { MissionNotice, MissionObservation } from '@agrover/contracts';

export type NoticeObservationRef = Pick<
  MissionObservation,
  'observationId' | 'capturedAt' | 'receivedAt' | 'delayedDelivery'
>;

/**
 * Une un aviso con la observación recibida por la plataforma.
 * La demora se toma del flag `delayedDelivery` (no de comparar relojes).
 */
export function resolveNoticeDelivery(
  notice: MissionNotice,
  observationsById: ReadonlyMap<string, NoticeObservationRef>,
): {
  simulatedAt: string;
  capturedAt: string | null;
  receivedAt: string | null;
  delayedDelivery: boolean;
  observationId: string | null;
} {
  const observation =
    notice.observationId != null
      ? observationsById.get(notice.observationId)
      : undefined;
  return {
    simulatedAt: notice.occurredAt,
    capturedAt: observation?.capturedAt ?? null,
    receivedAt: observation?.receivedAt ?? null,
    delayedDelivery: observation?.delayedDelivery === true,
    observationId: notice.observationId,
  };
}

export function indexObservationsById(
  observations: readonly NoticeObservationRef[],
): Map<string, NoticeObservationRef> {
  const map = new Map<string, NoticeObservationRef>();
  for (const observation of observations) {
    map.set(observation.observationId, observation);
  }
  return map;
}
