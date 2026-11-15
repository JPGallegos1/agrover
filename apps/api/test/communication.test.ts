import type {
  ListNoticesResponse,
  ListObservationsResponse,
  MissionAvailableContext,
  MissionRunDetail,
} from '@agrover/contracts';
import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import '../src/index';
import {
  DEMO_DISCONNECT_END_STEP_INDEX,
  DEMO_DISCONNECT_START_STEP_INDEX,
} from '../src/simulation/demo-link';
import { DEMO_DAMAGE_STEP_INDEX } from '../src/simulation/demo-notices';

const origin = 'http://127.0.0.1:5173';

type CoordinatorStorage = {
  get: <T>(key: string) => Promise<T | undefined>;
  put: (key: string, value: unknown) => Promise<void>;
  getAlarm: () => Promise<number | null>;
  setAlarm: (due: number) => Promise<void>;
};

type Checkpoint = {
  startedAtWallMs: number;
  stepWallMs: number;
  roverCount: number;
  localConfirmedSequence: number;
  sourceSequence: number;
  totalSequences: number;
  linkStatus: 'connected' | 'disconnected';
};

async function createRun(): Promise<MissionRunDetail> {
  const response = await exports.default.fetch(
    new Request('https://example.com/runs', {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ scenarioKey: 'demo-default' }),
    }),
  );
  expect(response.status).toBe(201);
  return (await response.json()) as MissionRunDetail;
}

async function startRun(runId: string): Promise<MissionRunDetail> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}/start`, {
      method: 'POST',
      headers: { Origin: origin },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as MissionRunDetail;
}

async function getRun(runId: string): Promise<MissionRunDetail> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}`, {
      headers: { Origin: origin },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as MissionRunDetail;
}

async function listObservations(runId: string): Promise<ListObservationsResponse> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}/observations`, {
      headers: { Origin: origin },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as ListObservationsResponse;
}

async function listNotices(runId: string): Promise<ListNoticesResponse> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}/notices`, {
      headers: { Origin: origin },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as ListNoticesResponse;
}

async function availableContext(runId: string): Promise<MissionAvailableContext> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}/available-context`, {
      headers: { Origin: origin },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as MissionAvailableContext;
}

function stubFor(runId: string) {
  return env.MISSION_RUN.get(env.MISSION_RUN.idFromName(runId));
}

async function withCoordinatorStorage(
  runId: string,
  fn: (storage: CoordinatorStorage) => Promise<void>,
): Promise<void> {
  const stub = stubFor(runId);
  await runInDurableObject(stub as never, async (_instance, state) => {
    await fn(state.storage as unknown as CoordinatorStorage);
  });
}

/** Avanza el reloj operativo según la captura en fuente (no sólo lo recibido). */
async function drainAlarms(runId: string, max = 40): Promise<number> {
  const stub = stubFor(runId);
  let ran = 0;
  for (let i = 0; i < max; i += 1) {
    await withCoordinatorStorage(runId, async (storage) => {
      const checkpoint = await storage.get<Checkpoint>('checkpoint');
      if (!checkpoint) {
        return;
      }
      const source = checkpoint.sourceSequence ?? checkpoint.localConfirmedSequence;
      const stepsDone = Math.floor(source / checkpoint.roverCount);
      checkpoint.startedAtWallMs = Date.now() - stepsDone * checkpoint.stepWallMs;
      await storage.put('checkpoint', checkpoint);
      if ((await storage.getAlarm()) == null) {
        await storage.setAlarm(Date.now() + 25);
      }
    });

    const didRun = await runDurableObjectAlarm(stub as never);
    if (!didRun) {
      break;
    }
    ran += 1;

    const detail = await getRun(runId);
    if (detail.status === 'completed') {
      break;
    }
  }
  return ran;
}

/** Deja vencidos exactamente `steps` pasos de misión desde el arranque. */
async function advanceWallToStep(runId: string, stepsDueZeroBased: number): Promise<void> {
  const stub = stubFor(runId);
  await withCoordinatorStorage(runId, async (storage) => {
    const checkpoint = await storage.get<Checkpoint>('checkpoint');
    expect(checkpoint).toBeTruthy();
    if (!checkpoint) {
      return;
    }
    checkpoint.startedAtWallMs = Date.now() - stepsDueZeroBased * checkpoint.stepWallMs;
    await storage.put('checkpoint', checkpoint);
    await storage.setAlarm(Date.now() + 20);
  });
  await runDurableObjectAlarm(stub as never);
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

    // Avanzar hasta estar dentro del corte (paso 3 inclusive ⇒ stepsDue=3 → primer paso del corte).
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
    expect(observations.observations.every((item) => item.sequence <= during.confirmedSequence)).toBe(
      true,
    );

    // El indicio de daño se captura en el corte: no debe estar en avisos públicos todavía.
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

  it('la recuperación entrega lecturas y hallazgos con captura original distinta de la recepción', async () => {
    const created = await createRun();
    await startRun(created.runId);

    for (let step = 0; step <= DEMO_DISCONNECT_START_STEP_INDEX; step += 1) {
      await advanceWallToStep(created.runId, step);
    }

    const during = await listObservations(created.runId);
    const confirmedDuring = during.confirmedSequence;
    expect(during.link.status).toBe('disconnected');
    expect(during.link.pendingCaptureCount).toBeGreaterThan(0);

    // Salir del corte: primer paso conectado después de DEMO_DISCONNECT_END_STEP_INDEX.
    const recoveryStep = DEMO_DISCONNECT_END_STEP_INDEX + 1;
    await advanceWallToStep(created.runId, recoveryStep);

    const after = await listObservations(created.runId);
    expect(after.link.status).toBe('connected');
    expect(after.link.pendingCaptureCount).toBe(0);
    expect(after.confirmedSequence).toBeGreaterThan(confirmedDuring);
    expect(after.observations.length).toBe(after.confirmedSequence);

    const delayed = after.observations.filter((item) => item.delayedDelivery);
    const live = after.observations.filter((item) => !item.delayedDelivery);
    expect(delayed.length).toBeGreaterThan(0);
    expect(live.length).toBeGreaterThan(0);
    expect(delayed.every((item) => item.sequence > confirmedDuring)).toBe(true);

    const notices = await listNotices(created.runId);
    const damage = notices.notices.find((notice) => notice.kind === 'visible_damage_indication');
    expect(damage).toBeTruthy();
    if (!damage) {
      return;
    }
    // occurredAt = captura simulada; createdAt = recepción en plataforma.
    expect(Date.parse(damage.createdAt)).toBeGreaterThanOrEqual(Date.parse(damage.occurredAt));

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

    // Completar hasta recuperación y un poco más.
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
      const checkpoint = await storage.get<Checkpoint>('checkpoint');
      expect(checkpoint).toBeTruthy();
      if (!checkpoint) {
        return;
      }
      // Misma ventana: alarma repetida no inventa filas.
      checkpoint.startedAtWallMs = Date.now() - (DEMO_DISCONNECT_END_STEP_INDEX + 2) * checkpoint.stepWallMs;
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

    // «Recarga»: nueva consulta HTTP refleja el mismo historial canónico.
    const again = await listObservations(created.runId);
    expect(again.observations.map((item) => item.observationId)).toEqual(
      history.observations.map((item) => item.observationId),
    );

    const context = await availableContext(created.runId);
    expect(context.observationIds.length).toBe(history.observations.length);
    expect(context.noticeIds.length).toBe(notices.notices.length);
  });
});
