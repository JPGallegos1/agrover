import type {
  ListObservationsResponse,
  MissionObservation,
  MissionRunDetail,
} from '@agrover/contracts';
import { evictDurableObject, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import '../src/index';

const origin = 'http://127.0.0.1:5173';

type CoordinatorStorage = {
  get: <T>(key: string) => Promise<T | undefined>;
  put: (key: string, value: unknown) => Promise<void>;
  delete: (key: string) => Promise<boolean>;
  deleteAlarm: () => Promise<void>;
  getAlarm: () => Promise<number | null>;
  setAlarm: (due: number) => Promise<void>;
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

/**
 * Dispara alarmas controlando el reloj operativo del coordinador.
 * No espera segundos reales ni asume un tick exacto: adelanta `startedAtWallMs`
 * para que el siguiente paso quede vencido y tolera despertares repetidos/atrasados.
 */
async function drainAlarms(runId: string, max = 40): Promise<number> {
  const stub = stubFor(runId);
  let ran = 0;
  for (let i = 0; i < max; i += 1) {
    await withCoordinatorStorage(runId, async (storage) => {
      const checkpoint = await storage.get<{
        startedAtWallMs: number;
        stepWallMs: number;
        roverCount: number;
        localConfirmedSequence: number;
        sourceSequence?: number;
        totalSequences: number;
      }>('checkpoint');
      if (!checkpoint) {
        return;
      }
      const source = checkpoint.sourceSequence ?? checkpoint.localConfirmedSequence;
      const stepsDone = Math.floor(source / checkpoint.roverCount);
      // Deja vencido exactamente el siguiente paso de misión (y no más).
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

describe('Simulación viva (comportamiento público T2)', () => {
  it('inicia una ejecución y reproduce una secuencia coherente y repetible por rover', async () => {
    const created = await createRun();
    expect(created.status).toBe('pending');
    expect(created.confirmedSequence).toBe(0);
    expect(created.totalSequences).toBeNull();

    const started = await startRun(created.runId);
    expect(started.status).toBe('running');
    expect(started.totalSequences).toBeGreaterThan(0);

    // La primera alarma ya quedó armada al iniciar; dispararla sin esperar el reloj real.
    const alarms = await drainAlarms(created.runId);
    expect(alarms).toBeGreaterThan(0);

    const history = await listObservations(created.runId);
    expect(history.observations.length).toBeGreaterThan(0);
    expect(history.confirmedSequence).toBe(history.observations.length);

    const sequences = history.observations.map((item) => item.sequence);
    expect(sequences).toEqual([...sequences].sort((a, b) => a - b));
    expect(new Set(sequences).size).toBe(sequences.length);

    for (const observation of history.observations) {
      expect(observation.runId).toBe(created.runId);
      expect(observation.payload.provenance).toBe('synthetic');
      expect(observation.payload.kind).toBe('rover_sample');
      expect(observation.roverId).toBe(observation.payload.roverId);
      expect(observation.payload.roverLabel.includes('T.A.T.U.')).toBe(true);
      expect(observation.payload.batteryPercent).toBeGreaterThan(0);
      expect(observation.payload.position.latitude).toBeTypeOf('number');
      expect(observation.payload.measurements.length).toBeGreaterThan(0);
      for (const reading of observation.payload.measurements) {
        expect(['valid', 'missing', 'invalid']).toContain(reading.validity);
        if (reading.validity === 'valid') {
          expect(reading.value).toBeTypeOf('number');
        } else {
          expect(reading.value).toBeNull();
        }
        expect(reading.label.length).toBeGreaterThan(0);
      }
    }

    // Trazabilidad: ambos rovers del escenario aparecen.
    const roverIds = new Set(history.observations.map((item) => item.roverId));
    expect(roverIds.size).toBe(created.rovers.length);
  });

  it('persiste antes de consultar: el historial HTTP refleja sólo muestras confirmadas', async () => {
    const created = await createRun();
    await startRun(created.runId);
    await drainAlarms(created.runId, 3);

    const history = await listObservations(created.runId);
    expect(history.observations.length).toBeGreaterThan(0);

    // Recarga / nueva consulta: mismo progreso canónico.
    const reloaded = await getRun(created.runId);
    expect(reloaded.confirmedSequence).toBe(history.confirmedSequence);
    expect(reloaded.status === 'running' || reloaded.status === 'completed').toBe(true);

    const historyAgain = await listObservations(created.runId);
    expect(historyAgain.observations.map((item) => item.observationId)).toEqual(
      history.observations.map((item) => item.observationId),
    );
  });

  it('tolera alarmas repetidas sin duplicar observaciones', async () => {
    const created = await createRun();
    await startRun(created.runId);
    const stub = stubFor(created.runId);

    // Primera oportunidad: sólo el primer paso está vencido.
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

    const first = await listObservations(created.runId);
    expect(first.observations.length).toBeGreaterThan(0);
    const firstCount = first.observations.length;
    const firstIds = first.observations.map((item) => item.observationId);

    // Misma ventana temporal / cursor D1: una alarma repetida no inventa filas nuevas.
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

    const second = await listObservations(created.runId);
    expect(second.observations.length).toBe(firstCount);
    expect(new Set(second.observations.map((item) => item.observationId)).size).toBe(firstCount);
    for (const id of firstIds) {
      expect(second.observations.some((item) => item.observationId === id)).toBe(true);
    }
  });

  it('ante atraso de alarma recupera varios pasos sin depender de ticks exactos', async () => {
    const created = await createRun();
    const started = await startRun(created.runId);
    const stub = stubFor(created.runId);

    // Controlar el reloj operativo: fingir que ya transcurrieron varios intervalos de pared.
    await withCoordinatorStorage(created.runId, async (storage) => {
      const checkpoint = await storage.get<{
        startedAtWallMs: number;
        stepWallMs: number;
        totalSequences: number;
        localConfirmedSequence: number;
      }>('checkpoint');
      expect(checkpoint).toBeTruthy();
      if (!checkpoint) {
        return;
      }
      checkpoint.startedAtWallMs = Date.now() - checkpoint.stepWallMs * 5;
      checkpoint.localConfirmedSequence = 0;
      await storage.put('checkpoint', checkpoint);
      await storage.setAlarm(Date.now() + 30_000);
    });

    expect(await runDurableObjectAlarm(stub as never)).toBe(true);

    const history = await listObservations(created.runId);
    // Un solo despertar atrasado debe recuperar más de un paso (acotado), no exactamente 1 tick.
    expect(history.observations.length).toBeGreaterThan(started.rovers.length);
    expect(history.confirmedSequence).toBe(history.observations.length);
  });

  it('al reactivar el coordinador conserva el avance confirmado y no duplica', async () => {
    const created = await createRun();
    await startRun(created.runId);
    await drainAlarms(created.runId, 4);

    const before = await listObservations(created.runId);
    expect(before.observations.length).toBeGreaterThan(0);

    const stub = stubFor(created.runId);
    await evictDurableObject(stub as never);

    // Tras reactivar (siguiente alarma / consulta), el progreso D1 permanece.
    await withCoordinatorStorage(created.runId, async (storage) => {
      const checkpoint = await storage.get<{ localConfirmedSequence: number }>('checkpoint');
      // El storage del DO sobrevive al eviction; la memoria no. Forzamos otra alarma.
      expect(checkpoint).toBeTruthy();
      await storage.setAlarm(Date.now() + 1_000);
    });
    await runDurableObjectAlarm(stub as never);

    const after = await listObservations(created.runId);
    expect(after.confirmedSequence).toBeGreaterThanOrEqual(before.confirmedSequence);
    expect(new Set(after.observations.map((item) => item.observationId)).size).toBe(
      after.observations.length,
    );
    for (const observation of before.observations) {
      expect(after.observations.some((item) => item.observationId === observation.observationId)).toBe(
        true,
      );
    }
  });

  it('reiniciar crea una ejecución diferenciada sin mezclar historiales', async () => {
    const first = await createRun();
    await startRun(first.runId);
    await drainAlarms(first.runId, 3);
    const firstHistory = await listObservations(first.runId);
    expect(firstHistory.observations.length).toBeGreaterThan(0);

    const second = await createRun();
    expect(second.runId).not.toBe(first.runId);
    const secondBeforeStart = await listObservations(second.runId);
    expect(secondBeforeStart.observations).toEqual([]);

    await startRun(second.runId);
    await drainAlarms(second.runId, 2);
    const secondHistory = await listObservations(second.runId);

    expect(secondHistory.observations.every((item) => item.runId === second.runId)).toBe(true);
    expect(firstHistory.observations.every((item) => item.runId === first.runId)).toBe(true);

    const firstIds = new Set(firstHistory.observations.map((item) => item.observationId));
    for (const observation of secondHistory.observations) {
      expect(firstIds.has(observation.observationId)).toBe(false);
    }

    // El historial de la primera ejecución sigue disponible.
    const firstAgain = await listObservations(first.runId);
    expect(firstAgain.observations.map((item: MissionObservation) => item.observationId)).toEqual(
      firstHistory.observations.map((item) => item.observationId),
    );
  });

  it('distingue mediciones válidas, faltantes e inválidas en la secuencia demo', async () => {
    const created = await createRun();
    await startRun(created.runId);
    await drainAlarms(created.runId, 30);

    const history = await listObservations(created.runId);
    const validities = new Set(
      history.observations.flatMap((item) => item.payload.measurements.map((m) => m.validity)),
    );
    expect(validities.has('valid')).toBe(true);
    expect(validities.has('missing') || validities.has('invalid')).toBe(true);
  });

  it('permite reintentar el arranque si el handoff al coordinador quedó a medias', async () => {
    const created = await createRun();
    await startRun(created.runId);

    // Simula fallo tras marcar D1 como running: sin checkpoint ni alarma en el DO.
    await withCoordinatorStorage(created.runId, async (storage) => {
      await storage.delete('checkpoint');
      await storage.deleteAlarm();
    });

    const running = await getRun(created.runId);
    expect(running.status).toBe('running');

    // Un nuevo POST /start debe rearmar el coordinador sin perder el estado canónico.
    const resumed = await startRun(created.runId);
    expect(resumed.status).toBe('running');

    await drainAlarms(created.runId, 3);
    const history = await listObservations(created.runId);
    expect(history.observations.length).toBeGreaterThan(0);
  });
});
