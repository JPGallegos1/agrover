import type { PowerRegionalContext, ScenarioContext } from '@agrover/contracts';
import {
  attachPowerContextToRun,
  createDb,
  findPowerContextByCacheKey,
  findPowerContextForRun,
  insertPowerContext,
  updatePowerContext,
  type PowerContextRow,
} from '@agrover/db';

import { fetchPowerDailyPoint } from './client';
import {
  POWER_COMMUNITY,
  POWER_PARAMETER_KEYS,
  POWER_TIME_STANDARD,
} from './constants';
import { buildCacheKey, normalizePowerOutcome, powerContextFromPayloadJson } from './normalize';

function rowToContext(row: PowerContextRow): PowerRegionalContext {
  return powerContextFromPayloadJson(row.id, row.payloadJson);
}

function isReusableReady(row: PowerContextRow): boolean {
  return row.status === 'ready';
}

/**
 * Obtiene o reutiliza el contexto POWER para la zona/período del escenario
 * y lo asocia a la ejecución. No inventa valores ante faltantes o errores.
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

  const cacheKey = buildCacheKey({
    latitude: args.scenario.zone.latitude,
    longitude: args.scenario.zone.longitude,
    startDate: args.scenario.period.startDate,
    endDate: args.scenario.period.endDate,
    timeStandard: POWER_TIME_STANDARD,
    community: POWER_COMMUNITY,
    parameters: POWER_PARAMETER_KEYS,
  });

  // Reutilizar sólo resultados ready; un 429/error previo puede reintentarse en otra ejecución.
  const cached = await findPowerContextByCacheKey(db, cacheKey);
  if (cached && isReusableReady(cached)) {
    await attachPowerContextToRun(db, {
      runId: args.runId,
      powerContextId: cached.id,
      attachedAt: now,
    });
    return rowToContext(cached);
  }

  const outcome = await fetchPowerDailyPoint({
    zone: args.scenario.zone,
    period: args.scenario.period,
    parameters: POWER_PARAMETER_KEYS,
    timeStandard: POWER_TIME_STANDARD,
    community: POWER_COMMUNITY,
  });

  const contextId = cached?.id ?? crypto.randomUUID();
  const normalized = normalizePowerOutcome({
    contextId,
    zone: args.scenario.zone,
    period: args.scenario.period,
    queriedAt: now,
    outcome,
  });

  const requestJson = JSON.stringify({
    cacheKey,
    zone: args.scenario.zone,
    period: args.scenario.period,
    parameters: POWER_PARAMETER_KEYS,
    timeStandard: POWER_TIME_STANDARD,
    community: POWER_COMMUNITY,
    requestUrl: normalized.requestUrl,
  });
  const payloadJson = JSON.stringify(normalized);

  let persisted: PowerContextRow;
  if (cached) {
    const updated = await updatePowerContext(db, cached.id, {
      status: normalized.status,
      provider: normalized.provider,
      queriedAt: now,
      requestJson,
      payloadJson,
      updatedAt: now,
    });
    persisted = updated ?? cached;
  } else {
    persisted = await insertPowerContext(db, {
      id: contextId,
      cacheKey,
      status: normalized.status,
      provider: normalized.provider,
      queriedAt: now,
      requestJson,
      payloadJson,
      createdAt: now,
      updatedAt: now,
    });
  }

  await attachPowerContextToRun(db, {
    runId: args.runId,
    powerContextId: persisted.id,
    attachedAt: now,
  });

  return rowToContext(persisted);
}

export async function getAttachedPowerContext(
  env: Env,
  runId: string,
): Promise<PowerRegionalContext | null> {
  const db = createDb(env.DB);
  const row = await findPowerContextForRun(db, runId);
  return row ? rowToContext(row) : null;
}
