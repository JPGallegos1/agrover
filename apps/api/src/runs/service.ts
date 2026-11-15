import type { CreateMissionRunRequest, MissionRunDetail } from '@agrover/contracts';
import { createDb, findMissionRunById, insertMissionRun } from '@agrover/db';

import { resolveScenario } from '../scenarios/demo';
import { rowToMissionRunDetail } from './serialize';

export class RunServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = 'RunServiceError';
  }
}

async function notifyCoordinator(env: Env, runId: string): Promise<void> {
  const id = env.MISSION_RUN.idFromName(runId);
  const stub = env.MISSION_RUN.get(id);
  await stub.fetch(
    new Request('https://do/bind', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ runId }),
    }),
  );
}

export async function createMissionRun(
  env: Env,
  body: CreateMissionRunRequest | undefined,
): Promise<MissionRunDetail> {
  const resolved = resolveScenario(body?.scenarioKey);
  if (!resolved) {
    throw new RunServiceError('Escenario no encontrado', 404, 'scenario_not_found');
  }

  const now = new Date();
  const runId = crypto.randomUUID();
  const db = createDb(env.DB);

  const row = await insertMissionRun(db, {
    id: runId,
    scenarioKey: resolved.scenario.key,
    status: 'pending',
    seed: crypto.randomUUID(),
    scenarioJson: JSON.stringify(resolved.scenario),
    roversJson: JSON.stringify(resolved.rovers),
    createdAt: now,
    updatedAt: now,
  });

  // Costura mínima para entregas posteriores: un DO por runId.
  await notifyCoordinator(env, runId);

  return rowToMissionRunDetail(row);
}

export async function getMissionRun(env: Env, runId: string): Promise<MissionRunDetail> {
  const db = createDb(env.DB);
  const row = await findMissionRunById(db, runId);
  if (!row) {
    throw new RunServiceError('Ejecución no encontrada', 404, 'run_not_found');
  }
  return rowToMissionRunDetail(row);
}
