import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { MissionNotice } from '@agrover/contracts';

import { indexObservationsById, resolveNoticeDelivery } from './notice-delivery.ts';
function sampleNotice(overrides: Partial<MissionNotice> = {}): MissionNotice {
  return {
    noticeId: 'notice:run:visible-damage-01',
    runId: 'run-1',
    kind: 'visible_damage_indication',
    recipient: 'agronomist',
    title: 'Indicio de daño visible para revisión',
    alertReason: 'Alteración foliar',
    presentationNote: 'No es una especie identificada',
    roverId: 'tatu-1',
    roverLabel: 'T.A.T.U. 1',
    position: { latitude: -32.9, longitude: -60.7 },
    occurredAt: '2026-11-15T10:00:00.000Z',
    createdAt: '2026-11-15T10:05:00.000Z',
    observationId: 'obs:1',
    evidence: null,
    associatedMeasurements: [],
    measurementsAssociationNote: 'notas',
    serviceEffect: null,
    ...overrides,
  };
}

describe('resolveNoticeDelivery', () => {
  it('usa delayedDelivery de la observación asociada, no la comparación de relojes', () => {
    const notice = sampleNotice();
    const byId = indexObservationsById([
      {
        observationId: 'obs:1',
        capturedAt: '2026-11-15T10:00:00.000Z',
        receivedAt: '2026-11-15T10:05:00.000Z',
        delayedDelivery: true,
      },
    ]);

    const delivery = resolveNoticeDelivery(notice, byId);
    assert.equal(delivery.simulatedAt, notice.occurredAt);
    assert.equal(delivery.capturedAt, '2026-11-15T10:00:00.000Z');
    assert.equal(delivery.receivedAt, '2026-11-15T10:05:00.000Z');
    assert.equal(delivery.delayedDelivery, true);
  });

  it('no marca demora si delayedDelivery es false aunque captura ≠ recepción', () => {
    const notice = sampleNotice();
    const byId = indexObservationsById([
      {
        observationId: 'obs:1',
        capturedAt: '2026-11-15T10:00:00.000Z',
        receivedAt: '2026-11-15T12:00:00.000Z',
        delayedDelivery: false,
      },
    ]);

    const delivery = resolveNoticeDelivery(notice, byId);
    assert.equal(delivery.delayedDelivery, false);
  });

  it('tolera avisos sin observación asociada', () => {
    const notice = sampleNotice({ observationId: null });
    const delivery = resolveNoticeDelivery(notice, new Map());
    assert.equal(delivery.capturedAt, null);
    assert.equal(delivery.receivedAt, null);
    assert.equal(delivery.delayedDelivery, false);
  });
});
