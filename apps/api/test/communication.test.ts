import type { MissionAvailableContext } from '@agrover/contracts';
import { runDurableObjectAlarm } from 'cloudflare:test';
import { exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import '../src/index';
import {
  DEMO_DISCONNECT_END_STEP_INDEX,
  DEMO_DISCONNECT_START_STEP_INDEX,
} from '../src/simulation/demo-link';
import { DEMO_DAMAGE_STEP_INDEX } from '../src/simulation/demo-notices';
import { generateRoverSample } from '../src/simulation/demo-timeline';
import {
  TEST_ORIGIN,
  advanceWallToStep,
  createRun,
  drainAlarms,
  getRun,
  listNotices,
  listObservations,
  startRun,
  stubFor,
  withCoordinatorStorage,
  type CoordinatorCheckpoint,
} from './mission-test-helpers';

async function availableContext(runId: string): Promise<MissionAvailableContext> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}/available-context`, {
      headers: { Origin: TEST_ORIGIN },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as MissionAvailableContext;
}

describe('Corte de comunicación y recuperación (comportamiento público T4)', () => {
  it('el guion ubica el daño dentro de la ventana de corte', () => {
    expect(DEMO_DAMAGE_STEP_INDEX).toBeGreaterThanOrEqual(DEMO_DISCONNECT_START_STEP_INDEX);
    expect(DEMO_DAMAGE_STEP_INDEX).toBeLessThanOrEqual(DEMO_DISCONNECT_END_STEP_INDEX);
  });

  it('durante el corte muestra desconexión y oculta capturas/avisos aún no recibidos', async () => {
    const created = await createRun();
    const started = await startRun(created.runId);
    expect(started.link.status).toBe('connected');

    for (let step = 0; step <= DEMO_DISCONNECT_START_STEP_INDEX; step += 1) {
      await advanceWallToStep(created.runId, step);
    }

    const during = await getRun(created.runId);
    expect(during.status).toBe('running');
    expect(during.link.status).toBe('disconnected');
    expect(during.link.pendingCaptureCount).toBeGreaterThan(0);
    expect(during.link.sourceSequence).toBeGreaterThan(during.confirmedSequence);
    expect(during.link.lastReceivedAt).not.toBeNull();
    expect(during.link.lastReceivedAgeMs).toBeTypeOf('number');
    expect(during.link.lastKnownByRover.length).toBeGreaterThan(0);

    const observations = await listObservations(created.runId);
    expect(observations.link.status).toBe('disconnected');
    expect(observations.observations.length).toBe(during.confirmedSequence);
    expect(
      observations.observations.every((item) => item.sequence <= during.confirmedSequence),
    ).toBe(true);

    const notices = await listNotices(created.runId);
    expect(notices.link.status).toBe('disconnected');
    expect(notices.notices.some((notice) => notice.kind === 'visible_damage_indication')).toBe(
      false,
    );

    const context = await availableContext(created.runId);
    expect(context.availability).toBe('platform_received_only');
    expect(context.link.status).toBe('disconnected');
    expect(context.observationIds.length).toBe(observations.observations.length);
    expect(context.noticeIds).toEqual(notices.notices.map((notice) => notice.noticeId));
    expect(context.note.toLowerCase()).toContain('plataforma');
    expect(context.note.toLowerCase()).toContain('pendiente');
  });

  it('durante el corte el pending de fuente sigue creciendo sin publicar observaciones', async () => {
    const created = await createRun();
    await startRun(created.runId);

    for (let step = 0; step <= DEMO_DISCONNECT_START_STEP_INDEX; step += 1) {
      await advanceWallToStep(created.runId, step);
    }
    const atStart = await getRun(created.runId);
    expect(atStart.link.status).toBe('disconnected');
    const pendingAtStart = atStart.link.pendingCaptureCount;
    expect(pendingAtStart).toBeGreaterThan(0);

    await advanceWallToStep(created.runId, DEMO_DISCONNECT_END_STEP_INDEX);
    const deeper = await getRun(created.runId);
    expect(deeper.link.status).toBe('disconnected');
    expect(deeper.link.pendingCaptureCount).toBeGreaterThan(pendingAtStart);
    expect(deeper.confirmedSequence).toBe(atStart.confirmedSequence);

    const observations = await listObservations(created.runId);
    expect(observations.observations.length).toBe(deeper.confirmedSequence);
  });

  it('la recuperación conserva tiempos de captura originales y marca entrega tardía en lecturas y hallazgos', async () => {
    const created = await createRun();
    await startRun(created.runId);

    // Semilla operativa del coordinador (no expuesta en el detalle público).
    let runSeed = created.runId;
    await withCoordinatorStorage(created.runId, async (storage) => {
      const checkpoint = await storage.get<{ seed: string }>('checkpoint');
      expect(checkpoint?.seed).toBeTruthy();
      runSeed = checkpoint?.seed ?? created.runId;
    });

    for (let step = 0; step <= DEMO_DISCONNECT_START_STEP_INDEX; step += 1) {
      await advanceWallToStep(created.runId, step);
    }

    const during = await listObservations(created.runId);
    const confirmedDuring = during.confirmedSequence;
    expect(during.link.status).toBe('disconnected');
    expect(during.link.pendingCaptureCount).toBeGreaterThan(0);

    const receptionBefore = Date.now();
    const recoveryStep = DEMO_DISCONNECT_END_STEP_INDEX + 1;
    await advanceWallToStep(created.runId, recoveryStep);
    const receptionAfter = Date.now();

    const after = await listObservations(created.runId);
    expect(after.link.status).toBe('connected');
    expect(after.link.pendingCaptureCount).toBe(0);
    expect(after.confirmedSequence).toBeGreaterThan(confirmedDuring);

    const delayed = after.observations.filter((item) => item.delayedDelivery);
    const live = after.observations.filter((item) => !item.delayedDelivery);
    expect(delayed.length).toBeGreaterThan(0);
    expect(live.length).toBeGreaterThan(0);
    expect(delayed.every((item) => item.sequence > confirmedDuring)).toBe(true);

    for (const observation of delayed) {
      const expected = generateRoverSample({
        seed: runSeed,
        sequence: observation.sequence,
        scenario: created.scenario,
        rovers: created.rovers,
      });
      // Captura original del reloj simulado; no se sustituye por la recepción.
      expect(observation.capturedAt).toBe(expected.simulatedAt);
      expect(observation.payload.simulatedAt).toBe(expected.simulatedAt);
      const receivedMs = Date.parse(observation.receivedAt);
      expect(receivedMs).toBeGreaterThanOrEqual(receptionBefore - 5_000);
      expect(receivedMs).toBeLessThanOrEqual(receptionAfter + 5_000);
      expect(observation.receivedAt).not.toBe(observation.capturedAt);
    }

    const notices = await listNotices(created.runId);
    const damage = notices.notices.find((notice) => notice.kind === 'visible_damage_indication');
    expect(damage).toBeTruthy();
    if (!damage) {
      return;
    }
    expect(damage.delayedDelivery).toBe(true);
    // occurredAt conserva la captura simulada del paso de daño.
    const damageSequence = after.observations.find(
      (item) => item.observationId === damage.observationId,
    );
    expect(damageSequence).toBeTruthy();
    if (damageSequence) {
      expect(damage.occurredAt).toBe(damageSequence.capturedAt);
      expect(damage.occurredAt).toBe(damageSequence.payload.simulatedAt);
    }
    const damageReceivedMs = Date.parse(damage.createdAt);
    expect(damageReceivedMs).toBeGreaterThanOrEqual(receptionBefore - 5_000);
    expect(damageReceivedMs).toBeLessThanOrEqual(receptionAfter + 5_000);
    expect(damage.createdAt).not.toBe(damage.occurredAt);

    const context = await availableContext(created.runId);
    expect(context.link.status).toBe('connected');
    expect(context.observationIds).toEqual(
      after.observations.map((item) => item.observationId),
    );
    expect(context.noticeIds).toContain(damage.noticeId);
  });

  it('reintentos y reconexiones no duplican observaciones ni avisos tras el corte', async () => {
    const created = await createRun();
    await startRun(created.runId);

    for (let step = 0; step <= DEMO_DISCONNECT_END_STEP_INDEX + 2; step += 1) {
      await advanceWallToStep(created.runId, step);
    }

    const firstObs = await listObservations(created.runId);
    const firstNotices = await listNotices(created.runId);
    expect(firstObs.observations.length).toBeGreaterThan(0);
    expect(firstNotices.notices.some((notice) => notice.kind === 'visible_damage_indication')).toBe(
      true,
    );

    const stub = stubFor(created.runId);
    await withCoordinatorStorage(created.runId, async (storage) => {
      const checkpoint = await storage.get<CoordinatorCheckpoint>('checkpoint');
      expect(checkpoint).toBeTruthy();
      if (!checkpoint) {
        return;
      }
      checkpoint.startedAtWallMs =
        Date.now() - (DEMO_DISCONNECT_END_STEP_INDEX + 2) * checkpoint.stepWallMs;
      checkpoint.localConfirmedSequence = 0;
      checkpoint.sourceSequence = 0;
      await storage.put('checkpoint', checkpoint);
      await storage.setAlarm(Date.now() + 1_000);
    });
    expect(await runDurableObjectAlarm(stub as never)).toBe(true);

    const secondObs = await listObservations(created.runId);
    const secondNotices = await listNotices(created.runId);
    expect(secondObs.observations.map((item) => item.observationId).sort()).toEqual(
      firstObs.observations.map((item) => item.observationId).sort(),
    );
    expect(secondNotices.notices.map((notice) => notice.noticeId).sort()).toEqual(
      firstNotices.notices.map((notice) => notice.noticeId).sort(),
    );
  });

  it('tras completar, el historial con entregas tardías se recupera al consultar de nuevo', async () => {
    const created = await createRun();
    await startRun(created.runId);
    await drainAlarms(created.runId);

    const completed = await getRun(created.runId);
    expect(completed.status).toBe('completed');
    expect(completed.link.status).toBe('connected');
    expect(completed.link.pendingCaptureCount).toBe(0);

    const history = await listObservations(created.runId);
    expect(history.observations.length).toBe(completed.totalSequences);
    expect(history.observations.some((item) => item.delayedDelivery)).toBe(true);
    expect(history.observations.some((item) => !item.delayedDelivery)).toBe(true);

    const notices = await listNotices(created.runId);
    expect(notices.notices.some((notice) => notice.kind === 'visible_damage_indication')).toBe(
      true,
    );
    expect(notices.notices.some((notice) => notice.kind === 'technical_contingency')).toBe(true);
    const damage = notices.notices.find((notice) => notice.kind === 'visible_damage_indication');
    expect(damage?.delayedDelivery).toBe(true);

    const again = await listObservations(created.runId);
    expect(again.observations.map((item) => item.observationId)).toEqual(
      history.observations.map((item) => item.observationId),
    );

    const context = await availableContext(created.runId);
    expect(context.observationIds.length).toBe(history.observations.length);
    expect(context.noticeIds.length).toBe(notices.notices.length);
  });
});
