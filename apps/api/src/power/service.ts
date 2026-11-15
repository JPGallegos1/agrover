import type { PowerRegionalContext, ScenarioContext } from '@agrover/contracts';
import {
  attachPowerContextToRun,
  createDb,
  findPowerContextForRun,
  findReusableReadyPowerContext,
  insertPowerContext,
  type PowerContextRow,
} from '@agrover/db';

import { fetchPowerDailyPoint, type PowerDailyRequest } from './client';
import {
  POWER_COMMUNITY,
  POWER_PARAMETER_KEYS,
  POWER_TIME_STANDARD,
} from './constants';
import { buildCacheKey, normalizePowerOutcome, powerContextFromPayloadJson } from './normalize';

function rowToContext(row: PowerContextRow): PowerRegionalContext {
  return powerContextFromPayloadJson(row.id, row.payloadJson);
}

function resolvePowerRequest(scenario: ScenarioContext): {
  request: PowerDailyRequest;
  cacheKey: string;
} {
  const request: PowerDailyRequest = {
    zone: scenario.zone,
    period: scenario.period,
    parameters: POWER_PARAMETER_KEYS,
    timeStandard: POWER_TIME_STANDARD,
    community: POWER_COMMUNITY,
  };
  const cacheKey = buildCacheKey({
    latitude: request.zone.latitude,
    longitude: request.zone.longitude,
    startDate: request.period.startDate,
    endDate: request.period.endDate,
    timeStandard: request.timeStandard ?? POWER_TIME_STANDARD,
    community: request.community ?? POWER_COMMUNITY,
    parameters: request.parameters ?? POWER_PARAMETER_KEYS,
  });
  return { request, cacheKey };
}

/**
 * Obtiene o reutiliza el contexto POWER para la zona/período del escenario
 * y lo asocia a la ejecución. Los snapshots son inmutables: un reintento en otra
 * ejecución no reescribe el contexto ya asociado a una ejecución previa.
 */
export async function ensurePowerContextForScenario(
  env: Env,
  args: { runId: string; scenario: ScenarioContext },
): Promise<PowerRegionalContext> {
  const db = createDb(env.DB);
  const now = new Date();

  // Una vez asociado a la ejecución (éxito o fallo), se conserva para procedencia estable.
  const existingForRun = await findPowerContextForRun(db, args.runId);
  if (existingForRun) {
    return rowToContext(existingForRun);
  }

  const { request, cacheKey } = resolvePowerRequest(args.scenario);

  const reusable = await findReusableReadyPowerContext(db, cacheKey);
  if (reusable) {
    const attached = await attachPowerContextToRun(db, {
      runId: args.runId,
      powerContextId: reusable.id,
      attachedAt: now,
    });
    return rowToContext(attached.context);
  }

  const outcome = await fetchPowerDailyPoint(request);

  // Otra carrera puede haber persistido un ready mientras consultábamos.
  const racedReady = await findReusableReadyPowerContext(db, cacheKey);
  if (racedReady) {
    const attached = await attachPowerContextToRun(db, {
      runId: args.runId,
      powerContextId: racedReady.id,
      attachedAt: now,
    });
    return rowToContext(attached.context);
  }

  const contextId = crypto.randomUUID();
  const normalized = normalizePowerOutcome({
    contextId,
    zone: request.zone,
    period: request.period,
    queriedAt: now,
    outcome,
  });

  const requestJson = JSON.stringify({
    cacheKey,
    ...request,
    requestUrl: normalized.requestUrl,
  });

  // Snapshot nuevo e inmutable (no se actualizan filas previas asociadas a otras ejecuciones).
  const inserted = await insertPowerContext(db, {
    id: contextId,
    cacheKey,
    status: normalized.status,
    provider: normalized.provider,
    queriedAt: now,
    requestJson,
    payloadJson: JSON.stringify(normalized),
    createdAt: now,
    updatedAt: now,
  });

  // Si un ready concurrente apareció tras el insert, preferirlo para esta ejecución nueva.
  const readyAfterInsert =
    inserted.status === 'ready'
      ? inserted
      : ((await findReusableReadyPowerContext(db, cacheKey)) ?? inserted);

  const attached = await attachPowerContextToRun(db, {
    runId: args.runId,
    powerContextId: readyAfterInsert.id,
    attachedAt: now,
  });

  return rowToContext(attached.context);
}

export async function getAttachedPowerContext(
  env: Env,
  runId: string,
): Promise<PowerRegionalContext | null> {
  const db = createDb(env.DB);
  const row = await findPowerContextForRun(db, runId);
  return row ? rowToContext(row) : null;
}
