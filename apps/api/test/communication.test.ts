import type {
  MissionAvailableContext,
  MissionLinkState,
  MissionObservation,
  MissionWsServerMessage,
} from '@agrover/contracts';
import {
  createEmptyMissionLiveState,
  isSnapshotMetaStale,
  reduceMissionLiveMessage,
  shouldReplaceLink,
  shouldReplaceStatus,
} from '@agrover/contracts';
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

  it('reintentar start durante el corte no borra recepción/ubicación del estado vivo', async () => {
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
    await waitFor((item) => item.type === 'link' && item.link.status === 'disconnected');

    const during = await getRun(created.runId);
    expect(during.link.status).toBe('disconnected');
    expect(during.link.lastReceivedAt).not.toBeNull();
    expect(during.link.lastKnownByRover.length).toBeGreaterThan(0);

    // Estado vivo del cliente tras el corte (recepción + ubicación).
    let live = createEmptyMissionLiveState();
    for (const message of messages) {
      live = reduceMissionLiveMessage(live, message, created.runId);
    }
    expect(live.link?.lastReceivedAt).toBe(during.link.lastReceivedAt);
    expect(live.link?.lastKnownByRover.length).toBeGreaterThan(0);
    const liveReceivedAt = live.link?.lastReceivedAt;
    const liveKnown = live.link?.lastKnownByRover;

    messages.length = 0;
    await startRun(created.runId);

    // El start repetido puede rebroadcast status canónico (p. ej. completed tras handoff
    // atrasado); el watermark por secuencia no debe borrar recepción/ubicación viva.
    await new Promise((resolve) => setTimeout(resolve, 150));
    for (const message of messages) {
      live = reduceMissionLiveMessage(live, message, created.runId);
    }
    expect(live.link?.lastReceivedAt).toBe(liveReceivedAt);
    expect(live.link?.lastKnownByRover).toEqual(liveKnown);

    // Aun si llegara un status con la misma secuencia y link vacío, el reducer conserva.
    const wipingStatus: MissionWsServerMessage = {
      type: 'status',
      runId: created.runId,
      status: 'running',
      confirmedSequence: live.confirmedSequence,
      totalSequences: live.totalSequences,
      link: {
        status: 'disconnected',
        lastReceivedAt: null,
        lastReceivedAgeMs: null,
        lastKnownByRover: [],
        pendingCaptureCount: during.link.pendingCaptureCount,
        sourceSequence: during.link.sourceSequence,
      },
    };
    live = reduceMissionLiveMessage(live, wipingStatus, created.runId);
    expect(live.link?.lastReceivedAt).toBe(liveReceivedAt);
    expect(live.link?.lastKnownByRover).toEqual(liveKnown);

    const afterRetry = await getRun(created.runId);
    expect(afterRetry.link.lastReceivedAt).toBe(during.link.lastReceivedAt);
    expect(afterRetry.link.lastKnownByRover.length).toBe(during.link.lastKnownByRover.length);
    socket.close(1000, 'done');
  });
});

describe('Watermark de link/status en el cliente vivo (casos bloqueantes)', () => {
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

  const observation = (sequence: number, runId = 'run-1'): MissionObservation => ({
    observationId: `obs-${sequence}`,
    runId,
    sequence,
    roverId: 'rover-1',
    capturedAt: '2025-12-01T00:00:00.000Z',
    receivedAt: '2025-12-01T00:00:00.000Z',
    delayedDelivery: false,
    payload: {
      kind: 'rover_sample',
      provenance: 'synthetic',
      roverId: 'rover-1',
      roverLabel: 'T.A.T.U. 1',
      position: { latitude: -32.9, longitude: -60.7 },
      batteryPercent: 90,
      roverStatus: 'active',
      measurements: [],
      simulatedAt: '2025-12-01T00:00:00.000Z',
      stepIndex: sequence,
    },
  });

  it('start repetido con misma secuencia no borra recepción/ubicación del estado vivo', () => {
    const rich = baseLink();
    let state = createEmptyMissionLiveState();
    state = reduceMissionLiveMessage(
      state,
      {
        type: 'link',
        runId: 'run-1',
        link: rich,
      },
      'run-1',
    );
    expect(state.link?.lastReceivedAt).toBe(rich.lastReceivedAt);

    state = reduceMissionLiveMessage(
      state,
      {
        type: 'status',
        runId: 'run-1',
        status: 'running',
        confirmedSequence: linkCursorConfirmed(rich),
        totalSequences: 24,
        link: {
          ...rich,
          lastReceivedAt: null,
          lastReceivedAgeMs: null,
          lastKnownByRover: [],
        },
      },
      'run-1',
    );

    expect(state.link?.lastReceivedAt).toBe(rich.lastReceivedAt);
    expect(state.link?.lastKnownByRover).toEqual(rich.lastKnownByRover);
    expect(shouldReplaceLink(rich, { ...rich, lastReceivedAt: null, lastKnownByRover: [] })).toBe(
      false,
    );
  });

  it('snapshot viejo no revierte el link tras recuperación (orden por secuencia)', () => {
    const recovered = baseLink({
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
    const staleOutage = baseLink({
      status: 'disconnected',
      pendingCaptureCount: 4,
      sourceSequence: 6,
    });

    let state = createEmptyMissionLiveState();
    state = reduceMissionLiveMessage(
      state,
      {
        type: 'link',
        runId: 'run-1',
        link: recovered,
      },
      'run-1',
    );
    state = reduceMissionLiveMessage(
      state,
      {
        type: 'observation',
        observation: observation(14),
      },
      'run-1',
    );
    expect(state.link?.status).toBe('connected');
    expect(state.confirmedSequence).toBe(14);

    expect(
      isSnapshotMetaStale(
        { confirmedSequence: state.confirmedSequence, link: state.link },
        { confirmedSequence: 6, link: staleOutage },
      ),
    ).toBe(true);

    state = reduceMissionLiveMessage(
      state,
      {
        type: 'snapshot',
        runId: 'run-1',
        status: 'running',
        confirmedSequence: 6,
        totalSequences: 24,
        link: staleOutage,
        observations: [observation(1), observation(2)],
        notices: [],
      },
      'run-1',
    );

    expect(state.link?.status).toBe('connected');
    expect(state.link?.sourceSequence).toBe(14);
    expect(state.link?.pendingCaptureCount).toBe(0);
    expect(state.observations.some((item) => item.sequence === 14)).toBe(true);
    expect(shouldReplaceLink(recovered, staleOutage)).toBe(false);
    expect(shouldReplaceStatus(14, 'running', 6, 'running')).toBe(false);
  });

  it('avanza status monotónicamente aunque las observaciones adelanten el watermark', () => {
    // Race típica: snapshot pending → observaciones suben confirmedSequence sin
    // tocar status → status running llega con secuencia menor o igual.
    let live = createEmptyMissionLiveState();
    const emptyLink = baseLink({
      status: 'connected',
      pendingCaptureCount: 0,
      sourceSequence: 0,
      lastReceivedAt: null,
      lastReceivedAgeMs: null,
      lastKnownByRover: [],
    });

    live = reduceMissionLiveMessage(
      live,
      {
        type: 'snapshot',
        runId: 'run-race',
        status: 'pending',
        confirmedSequence: 0,
        totalSequences: 24,
        link: emptyLink,
        observations: [],
        notices: [],
      },
      'run-race',
    );
    expect(live.status).toBe('pending');

    live = reduceMissionLiveMessage(
      live,
      {
        type: 'observation',
        observation: observation(1, 'run-race'),
      },
      'run-race',
    );
    live = reduceMissionLiveMessage(
      live,
      {
        type: 'observation',
        observation: observation(2, 'run-race'),
      },
      'run-race',
    );
    expect(live.confirmedSequence).toBe(2);
    expect(live.status).toBe('pending');

    // Running con secuencia 0 (al start) no debe quedar rechazado por el watermark.
    live = reduceMissionLiveMessage(
      live,
      {
        type: 'status',
        runId: 'run-race',
        status: 'running',
        confirmedSequence: 0,
        totalSequences: 24,
        link: emptyLink,
      },
      'run-race',
    );
    expect(live.status).toBe('running');
    expect(live.confirmedSequence).toBe(2);

    // Pending atrasado con más secuencia no debe pisar running.
    live = reduceMissionLiveMessage(
      live,
      {
        type: 'snapshot',
        runId: 'run-race',
        status: 'pending',
        confirmedSequence: 4,
        totalSequences: 24,
        link: baseLink({
          status: 'connected',
          pendingCaptureCount: 0,
          sourceSequence: 4,
        }),
        observations: [observation(3, 'run-race'), observation(4, 'run-race')],
        notices: [],
      },
      'run-race',
    );
    expect(live.status).toBe('running');
    expect(live.confirmedSequence).toBe(4);

    expect(shouldReplaceStatus(2, 'pending', 2, 'running')).toBe(true);
    expect(shouldReplaceStatus(2, 'running', 4, 'pending')).toBe(false);
    expect(shouldReplaceStatus(0, 'running', 0, 'pending')).toBe(false);
    expect(shouldReplaceStatus(10, 'running', 10, 'completed')).toBe(true);
  });
});

function linkCursorConfirmed(link: MissionLinkState): number {
  return Math.max(0, link.sourceSequence - link.pendingCaptureCount);
}
