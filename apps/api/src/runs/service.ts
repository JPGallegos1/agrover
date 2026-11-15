import type {
  CreateMissionRunRequest,
  GetPowerContextResponse,
  ListNoticesResponse,
  ListObservationsResponse,
  MissionAvailableContext,
  MissionNotice,
  MissionRunDetail,
  ScenarioContext,
} from '@agrover/contracts';
import {
  createDb,
  findFindingById,
  findMissionRunById,
  insertMissionRun,
  listFindingsByRun,
  listObservationsByRun,
  updateMissionRunLifecycle,
} from '@agrover/db';

import { ensurePowerContextForScenario, getAttachedPowerContext } from '../power/service';
import { buildSimulationPlan } from '../simulation/demo-timeline';
import { resolveScenario } from '../scenarios/demo';
import { buildAvailableContext, buildMissionLinkStateFromRows } from './link-state';
import { rowToMissionNotice, rowToMissionObservation, rowToMissionRunDetail } from './serialize';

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

async function notifyCoordinatorBind(env: Env, runId: string): Promise<void> {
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

async function notifyCoordinatorStart(
  env: Env,
  args: {
    runId: string;
    seed: string;
    scenarioJson: string;
    roversJson: string;
  },
): Promise<{ totalSequences: number; stepWallMs: number }> {
  const id = env.MISSION_RUN.idFromName(args.runId);
  const stub = env.MISSION_RUN.get(id);
  const response = await stub.fetch(
    new Request('https://do/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        runId: args.runId,
        seed: args.seed,
        scenario: JSON.parse(args.scenarioJson),
        rovers: JSON.parse(args.roversJson),
      }),
    }),
  );
  if (!response.ok) {
    throw new RunServiceError('No se pudo armar el coordinador', 502, 'coordinator_start_failed');
  }
  return (await response.json()) as { totalSequences: number; stepWallMs: number };
}

async function detailForRow(
  env: Env,
  row: NonNullable<Awaited<ReturnType<typeof findMissionRunById>>>,
): Promise<MissionRunDetail> {
  const db = createDb(env.DB);
  const observations = await listObservationsByRun(db, row.id);
  const link = buildMissionLinkStateFromRows(row, observations);
  return rowToMissionRunDetail(row, link);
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
    confirmedSequence: 0,
    totalSequences: null,
    linkStatus: 'connected',
    lastReceivedAt: null,
    sourceSequence: 0,
    createdAt: now,
    updatedAt: now,
  });

  await notifyCoordinatorBind(env, runId);

  // POWER se obtiene bajo demanda (GET power-context / available-context) para no
  // bloquear la creación ni el recorrido sintético ante fallos del proveedor (ADR-0009).
  return detailForRow(env, row);
}

export async function getMissionRun(env: Env, runId: string): Promise<MissionRunDetail> {
  const db = createDb(env.DB);
  const row = await findMissionRunById(db, runId);
  if (!row) {
    throw new RunServiceError('Ejecución no encontrada', 404, 'run_not_found');
  }
  return detailForRow(env, row);
}

export async function startMissionRun(env: Env, runId: string): Promise<MissionRunDetail> {
  const db = createDb(env.DB);
  const row = await findMissionRunById(db, runId);
  if (!row) {
    throw new RunServiceError('Ejecución no encontrada', 404, 'run_not_found');
  }

  if (row.status === 'completed') {
    return detailForRow(env, row);
  }

  if (row.status !== 'pending' && row.status !== 'paused' && row.status !== 'running') {
    throw new RunServiceError('La ejecución no puede iniciarse', 409, 'run_not_startable');
  }

  if (!row.seed) {
    throw new RunServiceError('La ejecución no tiene semilla', 500, 'run_missing_seed');
  }

  const rovers = JSON.parse(row.roversJson) as unknown[];
  const plan = buildSimulationPlan(Array.isArray(rovers) ? rovers.length : 0);
  if (plan.roverCount < 1) {
    throw new RunServiceError('La ejecución no tiene rovers', 500, 'run_missing_rovers');
  }

  // Si ya está running, reintentar el handoff al coordinador sin resetear el cursor D1
  // (arrastre D1 confirmado / DO sin checkpoint tras un fallo transitorio).
  if (row.status === 'running') {
    await notifyCoordinatorStart(env, {
      runId,
      seed: row.seed,
      scenarioJson: row.scenarioJson,
      roversJson: row.roversJson,
    });
    const refreshed = await findMissionRunById(db, runId);
    return detailForRow(env, refreshed ?? row);
  }

  // Confirmar estado canónico en D1 antes de presentar el arranque como listo.
  const updated = await updateMissionRunLifecycle(db, runId, {
    status: 'running',
    confirmedSequence: row.confirmedSequence ?? 0,
    totalSequences: plan.totalSequences,
    updatedAt: new Date(),
  });
  if (!updated) {
    throw new RunServiceError('No se pudo actualizar la ejecución', 500, 'run_update_failed');
  }

  // Si el handoff al DO falla, D1 ya está en running: un nuevo POST /start lo rearma.
  await notifyCoordinatorStart(env, {
    runId,
    seed: row.seed,
    scenarioJson: row.scenarioJson,
    roversJson: row.roversJson,
  });

  return detailForRow(env, updated);
}

export async function listMissionObservations(
  env: Env,
  runId: string,
  afterSequence = 0,
): Promise<ListObservationsResponse> {
  const db = createDb(env.DB);
  const row = await findMissionRunById(db, runId);
  if (!row) {
    throw new RunServiceError('Ejecución no encontrada', 404, 'run_not_found');
  }

  const allRows = await listObservationsByRun(db, runId);
  const observations = afterSequence > 0 ? allRows.filter((item) => item.sequence > afterSequence) : allRows;
  const link = buildMissionLinkStateFromRows(row, allRows);
  return {
    runId,
    confirmedSequence: row.confirmedSequence ?? 0,
    totalSequences: row.totalSequences ?? null,
    link,
    observations: observations.map(rowToMissionObservation),
  };
}

export async function listMissionNotices(env: Env, runId: string): Promise<ListNoticesResponse> {
  const db = createDb(env.DB);
  const row = await findMissionRunById(db, runId);
  if (!row) {
    throw new RunServiceError('Ejecución no encontrada', 404, 'run_not_found');
  }

  const notices = await listFindingsByRun(db, runId);
  const observations = await listObservationsByRun(db, runId);
  const link = buildMissionLinkStateFromRows(row, observations);
  return {
    runId,
    link,
    notices: notices.map(rowToMissionNotice),
  };
}

export async function getMissionNotice(
  env: Env,
  runId: string,
  noticeId: string,
): Promise<MissionNotice> {
  const db = createDb(env.DB);
  const run = await findMissionRunById(db, runId);
  if (!run) {
    throw new RunServiceError('Ejecución no encontrada', 404, 'run_not_found');
  }

  const row = await findFindingById(db, runId, noticeId);
  if (!row) {
    throw new RunServiceError('Aviso no encontrado', 404, 'notice_not_found');
  }
  return rowToMissionNotice(row);
}

function scenarioFromRow(row: { scenarioJson: string }): ScenarioContext {
  return JSON.parse(row.scenarioJson) as ScenarioContext;
}

/**
 * Frontera de consulta para futuros consumidores de IA.
 * Sólo expone lo recibido por la plataforma (ADR-0005 / ADR-0008) más el contexto POWER de la ejecución.
 */
export async function getMissionAvailableContext(
  env: Env,
  runId: string,
): Promise<MissionAvailableContext> {
  const db = createDb(env.DB);
  const row = await findMissionRunById(db, runId);
  if (!row) {
    throw new RunServiceError('Ejecución no encontrada', 404, 'run_not_found');
  }

  const observationRows = await listObservationsByRun(db, runId);
  const noticeRows = await listFindingsByRun(db, runId);
  let power = await getAttachedPowerContext(env, runId);
  if (!power) {
    try {
      power = await ensurePowerContextForScenario(env, {
        runId,
        scenario: scenarioFromRow(row),
      });
    } catch {
      power = null;
    }
  }

  return buildAvailableContext({
    row,
    observations: observationRows.map(rowToMissionObservation),
    noticeIds: noticeRows.map((item) => item.id),
    power,
  });
}

/**
 * Contexto POWER de la ejecución: consulta/reutiliza y conserva procedencia en D1.
 */
export async function getMissionPowerContext(
  env: Env,
  runId: string,
): Promise<GetPowerContextResponse> {
  const db = createDb(env.DB);
  const row = await findMissionRunById(db, runId);
  if (!row) {
    throw new RunServiceError('Ejecución no encontrada', 404, 'run_not_found');
  }

  const power = await ensurePowerContextForScenario(env, {
    runId,
    scenario: scenarioFromRow(row),
  });

  return { runId, power };
}
