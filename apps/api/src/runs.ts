import type {
  ApiErrorResponse,
  CreateMissionRunRequest,
  MissionRun,
  MissionRunListResponse,
  MissionRunStatus,
  MissionRunSummary,
  ScenarioListResponse,
} from '@agrover/contracts';
import {
  createDb,
  findMissionRun,
  insertMissionRun,
  listRecentMissionRuns,
  type MissionRunRecord,
} from '@agrover/db';

import { DEFAULT_SCENARIO_KEY, findScenario, listScenarios } from './scenarios';

const RECENT_RUNS_LIMIT = 20;

function errorResponse(status: number, error: string): Response {
  return Response.json({ error } satisfies ApiErrorResponse, { status });
}

function toSummary(row: MissionRunRecord): MissionRunSummary {
  return {
    runId: row.id,
    status: row.status as MissionRunStatus,
    scenarioKey: row.scenarioKey,
    createdAt: row.createdAt.toISOString(),
  };
}

function toMissionRun(row: MissionRunRecord): MissionRun | null {
  const scenario = findScenario(row.scenarioKey);
  if (!scenario) {
    return null;
  }
  return {
    ...toSummary(row),
    updatedAt: row.updatedAt.toISOString(),
    scenario: scenario.context,
    rovers: scenario.rovers,
  };
}

async function readCreateRequest(request: Request): Promise<CreateMissionRunRequest | null> {
  const text = await request.text();
  if (!text.trim()) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? (parsed as CreateMissionRunRequest) : null;
  } catch {
    return null;
  }
}

export function handleListScenarios(): Response {
  const body: ScenarioListResponse = {
    scenarios: listScenarios().map((scenario) => scenario.context),
  };
  return Response.json(body);
}

export async function handleCreateRun(request: Request, env: Env): Promise<Response> {
  const input = await readCreateRequest(request);
  if (!input) {
    return errorResponse(400, 'Cuerpo JSON inválido');
  }
  const scenarioKey = input.scenarioKey ?? DEFAULT_SCENARIO_KEY;
  const scenario = findScenario(scenarioKey);
  if (!scenario) {
    return errorResponse(400, `Escenario desconocido: ${scenarioKey}`);
  }

  const row = await insertMissionRun(createDb(env.DB), {
    id: crypto.randomUUID(),
    scenarioKey,
    status: 'pending',
    now: new Date(),
  });
  return Response.json(toMissionRun(row), { status: 201 });
}

export async function handleListRuns(env: Env): Promise<Response> {
  const rows = await listRecentMissionRuns(createDb(env.DB), RECENT_RUNS_LIMIT);
  const body: MissionRunListResponse = { runs: rows.map(toSummary) };
  return Response.json(body);
}

export async function handleGetRun(runId: string, env: Env): Promise<Response> {
  const row = await findMissionRun(createDb(env.DB), runId);
  if (!row) {
    return errorResponse(404, 'Ejecución no encontrada');
  }
  const run = toMissionRun(row);
  if (!run) {
    return errorResponse(
      500,
      `El escenario ${row.scenarioKey} de la ejecución ya no está disponible`,
    );
  }
  return Response.json(run);
}
