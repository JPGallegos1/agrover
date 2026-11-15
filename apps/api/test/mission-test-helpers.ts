import type {
  ListNoticesResponse,
  ListObservationsResponse,
  MissionRunDetail,
} from '@agrover/contracts';
import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { expect } from 'vitest';

export const TEST_ORIGIN = 'http://127.0.0.1:5173';

export type CoordinatorStorage = {
  get: <T>(key: string) => Promise<T | undefined>;
  put: (key: string, value: unknown) => Promise<void>;
  delete: (key: string) => Promise<boolean>;
  deleteAlarm: () => Promise<void>;
  getAlarm: () => Promise<number | null>;
  setAlarm: (due: number) => Promise<void>;
};

export type CoordinatorCheckpoint = {
  startedAtWallMs: number;
  stepWallMs: number;
  roverCount: number;
  localConfirmedSequence: number;
  sourceSequence?: number;
  totalSequences: number;
  linkStatus?: 'connected' | 'disconnected';
};

export function stubFor(runId: string) {
  return env.MISSION_RUN.get(env.MISSION_RUN.idFromName(runId));
}

export async function withCoordinatorStorage(
  runId: string,
  fn: (storage: CoordinatorStorage) => Promise<void>,
): Promise<void> {
  const stub = stubFor(runId);
  await runInDurableObject(stub as never, async (_instance, state) => {
    await fn(state.storage as unknown as CoordinatorStorage);
  });
}

export async function createRun(): Promise<MissionRunDetail> {
  const response = await exports.default.fetch(
    new Request('https://example.com/runs', {
      method: 'POST',
      headers: {
        Origin: TEST_ORIGIN,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ scenarioKey: 'demo-default' }),
    }),
  );
  expect(response.status).toBe(201);
  return (await response.json()) as MissionRunDetail;
}

export async function startRun(runId: string): Promise<MissionRunDetail> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}/start`, {
      method: 'POST',
      headers: { Origin: TEST_ORIGIN },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as MissionRunDetail;
}

export async function getRun(runId: string): Promise<MissionRunDetail> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}`, {
      headers: { Origin: TEST_ORIGIN },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as MissionRunDetail;
}

export async function listObservations(runId: string): Promise<ListObservationsResponse> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}/observations`, {
      headers: { Origin: TEST_ORIGIN },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as ListObservationsResponse;
}

export async function listNotices(runId: string): Promise<ListNoticesResponse> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}/notices`, {
      headers: { Origin: TEST_ORIGIN },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as ListNoticesResponse;
}

/**
 * Avanza alarmas controlando el reloj operativo según la captura en fuente.
 * No espera segundos reales ni asume un tick exacto.
 */
export async function drainAlarms(runId: string, max = 40): Promise<number> {
  const stub = stubFor(runId);
  let ran = 0;
  for (let i = 0; i < max; i += 1) {
    await withCoordinatorStorage(runId, async (storage) => {
      const checkpoint = await storage.get<CoordinatorCheckpoint>('checkpoint');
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

/** Deja vencidos exactamente `stepsDueZeroBased` pasos de misión desde el arranque. */
export async function advanceWallToStep(
  runId: string,
  stepsDueZeroBased: number,
): Promise<void> {
  const stub = stubFor(runId);
  await withCoordinatorStorage(runId, async (storage) => {
    const checkpoint = await storage.get<CoordinatorCheckpoint>('checkpoint');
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
