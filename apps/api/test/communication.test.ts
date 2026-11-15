import type {
  MissionAvailableContext,
  MissionLinkState,
  MissionWsServerMessage,
} from '@agrover/contracts';
import { shouldReplaceLink, shouldReplaceStatus } from '@agrover/contracts';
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

  it('reintentar start durante el corte conserva recepción y ubicaciones en el link WS', async () => {
    const created = await createRun();

    const upgrade = await exports.default.fetch(
      new Request(`https://example.com/runs/${encodeURIComponent(created.runId)}/ws`, {
        headers: {
          Upgrade: 'websocket',
          Origin: TEST_ORIGIN,
        },
      }),
    );
    expect(upgrade.status).toBe(101);
    const socket = upgrade.webSocket;
    expect(socket).toBeTruthy();
    if (!socket) {
      return;
    }
    socket.accept();

    const messages: MissionWsServerMessage[] = [];
    socket.addEventListener('message', (event) => {
      if (typeof event.data === 'string') {
        messages.push(JSON.parse(event.data) as MissionWsServerMessage);
      }
    });

    const waitFor = async (
      predicate: (message: MissionWsServerMessage) => boolean,
    ): Promise<MissionWsServerMessage> => {
      const existing = messages.find(predicate);
      if (existing) {
        return existing;
      }
      return new Promise<MissionWsServerMessage>((resolve, reject) => {
        const timer = setTimeout(() => {
          socket.removeEventListener('message', onMessage);
          reject(new Error('Timeout esperando mensaje WebSocket'));
        }, 2_000);
        const onMessage = (event: MessageEvent) => {
          if (typeof event.data !== 'string') {
            return;
          }
          const parsed = JSON.parse(event.data) as MissionWsServerMessage;
          if (predicate(parsed)) {
            clearTimeout(timer);
            socket.removeEventListener('message', onMessage);
            resolve(parsed);
          }
        };
        socket.addEventListener('message', onMessage);
      });
    };

    await waitFor((item) => item.type === 'snapshot');
    await startRun(created.runId);
    await waitFor((item) => item.type === 'status' && item.status === 'running');

    for (let step = 0; step <= DEMO_DISCONNECT_START_STEP_INDEX; step += 1) {
      await advanceWallToStep(created.runId, step);
    }

    const during = await getRun(created.runId);
    expect(during.link.status).toBe('disconnected');
    expect(during.link.lastReceivedAt).not.toBeNull();
    expect(during.link.lastKnownByRover.length).toBeGreaterThan(0);

    messages.length = 0;
    await startRun(created.runId);
    const resumed = await waitFor(
      (item) => item.type === 'status' && item.status === 'running',
    );
    expect(resumed.type).toBe('status');
    if (resumed.type !== 'status') {
      return;
    }
    expect(resumed.link.status).toBe('disconnected');
    expect(resumed.link.lastReceivedAt).toBe(during.link.lastReceivedAt);
    expect(resumed.link.lastKnownByRover.length).toBe(during.link.lastKnownByRover.length);
    expect(resumed.link.lastReceivedAgeMs).toBeTypeOf('number');
    socket.close(1000, 'done');
  });
});

describe('Watermark de link/status en el cliente vivo', () => {
  const baseLink = (overrides: Partial<MissionLinkState> = {}): MissionLinkState => ({
    status: 'disconnected',
    lastReceivedAt: '2025-12-01T00:00:10.000Z',
    lastReceivedAgeMs: 5_000,
    lastKnownByRover: [
      {
        roverId: 'rover-1',
        roverLabel: 'T.A.T.U. 1',
        position: { latitude: -32.9, longitude: -60.7 },
        capturedAt: '2025-12-01T00:00:10.000Z',
        receivedAt: '2025-12-01T00:00:10.000Z',
        sequence: 2,
      },
    ],
    pendingCaptureCount: 4,
    sourceSequence: 6,
    ...overrides,
  });

  it('rechaza un link de snapshot atrasado tras la recuperación', () => {
    const current = baseLink({
      status: 'connected',
      pendingCaptureCount: 0,
      sourceSequence: 14,
      lastKnownByRover: [
        {
          roverId: 'rover-1',
          roverLabel: 'T.A.T.U. 1',
          position: { latitude: -32.91, longitude: -60.71 },
          capturedAt: '2025-12-01T00:00:40.000Z',
          receivedAt: '2025-12-01T00:00:40.000Z',
          sequence: 14,
        },
      ],
    });
    const stale = baseLink({
      status: 'disconnected',
      pendingCaptureCount: 4,
      sourceSequence: 6,
    });
    expect(shouldReplaceLink(current, stale)).toBe(false);
  });

  it('rechaza un fallback vacío que borraría recepción conocida', () => {
    const current = baseLink();
    const emptyFallback = baseLink({
      lastReceivedAt: null,
      lastReceivedAgeMs: null,
      lastKnownByRover: [],
    });
    expect(shouldReplaceLink(current, emptyFallback)).toBe(false);
  });

  it('no aplica status con confirmedSequence menor', () => {
    expect(shouldReplaceStatus(10, 'running', 6, 'running')).toBe(false);
    expect(shouldReplaceStatus(10, 'running', 10, 'running')).toBe(true);
    expect(shouldReplaceStatus(10, 'completed', 10, 'running')).toBe(false);
  });
});
