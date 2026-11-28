import type { MissionNotice, MissionObservation } from '@agrover/contracts';
import { runDurableObjectAlarm } from 'cloudflare:test';
import { exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import '../src/index';
import { DEMO_EVIDENCE_VISIBLE_DAMAGE_ID } from '../src/evidence/catalog';
import {
  DEMO_CONTINGENCY_STEP_INDEX,
  DEMO_DAMAGE_STEP_INDEX,
} from '../src/simulation/demo-notices';
import {
  TEST_ORIGIN,
  advanceWallToStep,
  createRun,
  drainAlarms,
  listNotices,
  listObservations,
  startRun,
  stubFor,
  withCoordinatorStorage,
} from './mission-test-helpers';

async function getNotice(runId: string, noticeId: string): Promise<MissionNotice> {
  const response = await exports.default.fetch(
    new Request(
      `https://example.com/runs/${encodeURIComponent(runId)}/notices/${encodeURIComponent(noticeId)}`,
      { headers: { Origin: TEST_ORIGIN } },
    ),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as MissionNotice;
}

function assertAssociatedMatchSource(
  notice: MissionNotice,
  source: MissionObservation,
): void {
  expect(notice.observationId).toBe(source.observationId);
  expect(notice.roverId).toBe(source.roverId);
  expect(notice.occurredAt).toBe(source.payload.simulatedAt);
  expect(notice.position).toEqual(source.payload.position);

  const sameObservation = notice.associatedMeasurements.filter(
    (item) => item.observationId === source.observationId,
  );
  expect(sameObservation.length).toBe(source.payload.measurements.length);

  for (const reading of sameObservation) {
    const sourceReading = source.payload.measurements.find(
      (item) => item.key === reading.measurementKey && item.depthCm === reading.depthCm,
    );
    expect(sourceReading).toBeTruthy();
    if (!sourceReading) {
      continue;
    }
    expect(reading.label).toBe(sourceReading.label);
    expect(reading.unit).toBe(sourceReading.unit);
    expect(reading.value).toBe(sourceReading.value);
    expect(reading.validity).toBe(sourceReading.validity);
    expect(reading.capturedAt).toBe(source.payload.simulatedAt);
    expect(reading.position).toEqual(source.payload.position);
  }
}

function assertCrossPointAssociation(
  notice: MissionNotice,
  history: MissionObservation[],
): void {
  const crossPoint = notice.associatedMeasurements.find(
    (item) => item.observationId !== notice.observationId,
  );
  expect(crossPoint).toBeTruthy();
  if (!crossPoint) {
    return;
  }

  const prior = history.find((item) => item.observationId === crossPoint.observationId);
  expect(prior).toBeTruthy();
  if (!prior) {
    return;
  }

  expect(crossPoint.capturedAt).toBe(prior.payload.simulatedAt);
  expect(crossPoint.capturedAt).not.toBe(notice.occurredAt);
  expect(crossPoint.position).toEqual(prior.payload.position);
  expect(crossPoint.position).not.toEqual(notice.position);

  const sourceReading = prior.payload.measurements.find(
    (item) => item.key === crossPoint.measurementKey && item.depthCm === crossPoint.depthCm,
  );
  expect(sourceReading).toBeTruthy();
  if (!sourceReading) {
    return;
  }
  expect(crossPoint.label).toBe(sourceReading.label);
  expect(crossPoint.unit).toBe(sourceReading.unit);
  expect(crossPoint.value).toBe(sourceReading.value);
  expect(crossPoint.validity).toBe(sourceReading.validity);
}

describe('Hallazgos y contingencias (comportamiento público T3)', () => {
  it('el escenario produce un indicio de daño visible y una contingencia técnica', async () => {
    const created = await createRun();
    await startRun(created.runId);
    await drainAlarms(created.runId);

    const listed = await listNotices(created.runId);
    expect(listed.runId).toBe(created.runId);

    const kinds = new Set(listed.notices.map((notice) => notice.kind));
    expect(kinds.has('visible_damage_indication')).toBe(true);
    expect(kinds.has('technical_contingency')).toBe(true);

    for (const notice of listed.notices) {
      expect(notice.presentationNote.length).toBeGreaterThan(0);
      expect(notice.presentationNote.toLowerCase()).not.toContain('especie identificada');
      expect(notice.alertReason.length).toBeGreaterThan(0);
      expect(notice.roverId.length).toBeGreaterThan(0);
      expect(notice.position.latitude).toBeTypeOf('number');
      expect(notice.occurredAt.length).toBeGreaterThan(0);
    }

    expect(DEMO_DAMAGE_STEP_INDEX).toBeLessThan(DEMO_CONTINGENCY_STEP_INDEX);
  });

  it('asocia evidencia, mediciones y destinatarios sin atribuir simultaneidad inexistente', async () => {
    const created = await createRun();
    await startRun(created.runId);
    await drainAlarms(created.runId);

    const listed = await listNotices(created.runId);
    const history = await listObservations(created.runId);
    const damage = listed.notices.find((notice) => notice.kind === 'visible_damage_indication');
    const contingency = listed.notices.find((notice) => notice.kind === 'technical_contingency');
    expect(damage).toBeTruthy();
    expect(contingency).toBeTruthy();
    if (!damage || !contingency) {
      return;
    }

    expect(damage.recipient).toBe('agronomist');
    expect(contingency.recipient).toBe('operations');

    expect(damage.evidence).toBeTruthy();
    expect(damage.evidence?.evidenceId).toBe(DEMO_EVIDENCE_VISIBLE_DAMAGE_ID);
    expect(damage.evidence?.provenance).toBe('synthetic');
    expect(damage.evidence?.sourceNote.length).toBeGreaterThan(0);
    expect(damage.evidence?.contentPath).toContain('/evidence/');

    expect(damage.measurementsAssociationNote.length).toBeGreaterThan(0);
    expect(damage.measurementsAssociationNote.toLowerCase()).toContain('simult');

    const damageSource = history.observations.find(
      (item) => item.observationId === damage.observationId,
    );
    const contingencySource = history.observations.find(
      (item) => item.observationId === contingency.observationId,
    );
    expect(damageSource).toBeTruthy();
    expect(contingencySource).toBeTruthy();
    if (!damageSource || !contingencySource) {
      return;
    }

    expect(damageSource.payload.stepIndex).toBe(DEMO_DAMAGE_STEP_INDEX);
    expect(contingencySource.payload.stepIndex).toBe(DEMO_CONTINGENCY_STEP_INDEX);

    assertAssociatedMatchSource(damage, damageSource);
    assertAssociatedMatchSource(contingency, contingencySource);

    // P3: asociación obtenida en otro momento/punto del recorrido (sin simultaneidad).
    assertCrossPointAssociation(damage, history.observations);
    assertCrossPointAssociation(contingency, history.observations);

    // La recepción en plataforma no se presenta como el momento de captura de las lecturas.
    const primaryDamageReading = damage.associatedMeasurements.find(
      (item) => item.observationId === damage.observationId,
    );
    expect(primaryDamageReading).toBeTruthy();
    expect(damage.createdAt).not.toBe(primaryDamageReading?.capturedAt);
    expect(damage.occurredAt).toBe(primaryDamageReading?.capturedAt);

    // El guion elige pasos con lecturas missing/invalid para no asociar sólo valores válidos.
    const damageValidities = new Set(
      damage.associatedMeasurements
        .filter((item) => item.observationId === damage.observationId)
        .map((item) => item.validity),
    );
    const contingencyValidities = new Set(
      contingency.associatedMeasurements
        .filter((item) => item.observationId === contingency.observationId)
        .map((item) => item.validity),
    );
    expect(damageValidities.has('missing')).toBe(true);
    expect(contingencyValidities.has('invalid')).toBe(true);

    const missing = damage.associatedMeasurements.find(
      (item) =>
        item.observationId === damage.observationId && item.validity === 'missing',
    );
    expect(missing?.value).toBeNull();
    expect(missing?.unit).toBe('% vol');

    const invalid = contingency.associatedMeasurements.find(
      (item) =>
        item.observationId === contingency.observationId && item.validity === 'invalid',
    );
    expect(invalid?.value).toBeNull();
    expect(invalid?.unit).toBe('dS/m');

    const detail = await getNotice(created.runId, damage.noticeId);
    expect(detail.noticeId).toBe(damage.noticeId);
    expect(detail.evidence?.objectKey).toBe(damage.evidence?.objectKey);
    expect(
      detail.associatedMeasurements
        .filter(
          (reading) =>
            reading.observationId === detail.observationId &&
            reading.measurementKey === 'soil_moisture',
        )
        .map((reading) => ({ depthCm: reading.depthCm, validity: reading.validity })),
    ).toEqual([
      { depthCm: 10, validity: 'missing' },
      { depthCm: 20, validity: 'missing' },
    ]);
  });

  it('expone el efecto de la contingencia (sector pendiente) sin exigir observación continua', async () => {
    const created = await createRun();
    await startRun(created.runId);
    // Llevar el reloj operativo hasta el paso de contingencia y drenar el resto.
    await advanceWallToStep(created.runId, DEMO_CONTINGENCY_STEP_INDEX);
    await drainAlarms(created.runId);

    let contingency = (await listNotices(created.runId)).notices.find(
      (notice) => notice.kind === 'technical_contingency',
    );
    for (let i = 0; i < 10 && !contingency; i += 1) {
      await drainAlarms(created.runId, 5);
      contingency = (await listNotices(created.runId)).notices.find(
        (notice) => notice.kind === 'technical_contingency',
      );
    }
    expect(contingency).toBeTruthy();
    if (!contingency) {
      return;
    }

    expect(contingency.serviceEffect).toBeTruthy();
    expect(contingency.serviceEffect?.kind).toBe('pending_sector');
    expect(contingency.serviceEffect?.pendingSectorLabel?.length).toBeGreaterThan(0);
    expect(contingency.serviceEffect?.summary.toLowerCase()).toContain('pendiente');
  });

  it('sirve la evidencia por su referencia canónica (sin portal de uploads)', async () => {
    const response = await exports.default.fetch(
      new Request(`https://example.com/evidence/${encodeURIComponent(DEMO_EVIDENCE_VISIBLE_DAMAGE_ID)}`, {
        headers: { Origin: TEST_ORIGIN },
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('image/svg+xml');
    const body = await response.text();
    expect(body).toContain('Indicio de daño visible');
    expect(body).toContain(DEMO_EVIDENCE_VISIBLE_DAMAGE_ID);
  });

  it('no duplica avisos ante alarmas repetidas', async () => {
    const created = await createRun();
    await startRun(created.runId);

    for (let i = 0; i < 40; i += 1) {
      await drainAlarms(created.runId, 1);
      const partial = await listNotices(created.runId);
      if (partial.notices.some((notice) => notice.kind === 'visible_damage_indication')) {
        break;
      }
    }

    const first = await listNotices(created.runId);
    expect(first.notices.some((notice) => notice.kind === 'visible_damage_indication')).toBe(true);
    const firstIds = first.notices.map((notice) => notice.noticeId).sort();
    const firstCount = first.notices.length;

    const stub = stubFor(created.runId);
    await withCoordinatorStorage(created.runId, async (storage) => {
      const checkpoint = await storage.get<{
        startedAtWallMs: number;
        localConfirmedSequence: number;
      }>('checkpoint');
      expect(checkpoint).toBeTruthy();
      if (!checkpoint) {
        return;
      }
      checkpoint.startedAtWallMs = Date.now();
      checkpoint.localConfirmedSequence = 0;
      await storage.put('checkpoint', checkpoint);
      await storage.setAlarm(Date.now() + 1_000);
    });
    expect(await runDurableObjectAlarm(stub as never)).toBe(true);

    const second = await listNotices(created.runId);
    expect(second.notices.length).toBe(firstCount);
    expect(second.notices.map((notice) => notice.noticeId).sort()).toEqual(firstIds);
  });
});
