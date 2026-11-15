import { eq } from 'drizzle-orm';

import type { Db } from './index';
import { missionRunPowerContexts, powerContexts } from './schema';

export type PowerContextRow = typeof powerContexts.$inferSelect;
export type NewPowerContextRow = typeof powerContexts.$inferInsert;
export type MissionRunPowerContextRow = typeof missionRunPowerContexts.$inferSelect;

export async function findPowerContextByCacheKey(
  db: Db,
  cacheKey: string,
): Promise<PowerContextRow | undefined> {
  return db.select().from(powerContexts).where(eq(powerContexts.cacheKey, cacheKey)).get();
}

export async function findPowerContextById(
  db: Db,
  contextId: string,
): Promise<PowerContextRow | undefined> {
  return db.select().from(powerContexts).where(eq(powerContexts.id, contextId)).get();
}

export async function insertPowerContext(
  db: Db,
  row: NewPowerContextRow,
): Promise<PowerContextRow> {
  return db.insert(powerContexts).values(row).returning().get();
}

/**
 * Actualiza un contexto existente (p. ej. reintento tras error) conservando el id/cache_key.
 */
export async function updatePowerContext(
  db: Db,
  contextId: string,
  patch: {
    status: string;
    provider: string;
    queriedAt: Date;
    requestJson: string;
    payloadJson: string;
    updatedAt: Date;
  },
): Promise<PowerContextRow | undefined> {
  return db
    .update(powerContexts)
    .set(patch)
    .where(eq(powerContexts.id, contextId))
    .returning()
    .get();
}

export async function findPowerContextForRun(
  db: Db,
  runId: string,
): Promise<PowerContextRow | undefined> {
  const link = await db
    .select()
    .from(missionRunPowerContexts)
    .where(eq(missionRunPowerContexts.runId, runId))
    .get();
  if (!link) {
    return undefined;
  }
  return findPowerContextById(db, link.powerContextId);
}

/**
 * Asocia una ejecución al contexto POWER utilizado.
 * Si ya hay asociación, la conserva (idempotente para la misma ejecución).
 */
export async function attachPowerContextToRun(
  db: Db,
  args: { runId: string; powerContextId: string; attachedAt: Date },
): Promise<MissionRunPowerContextRow> {
  const existing = await db
    .select()
    .from(missionRunPowerContexts)
    .where(eq(missionRunPowerContexts.runId, args.runId))
    .get();
  if (existing) {
    return existing;
  }
  return db
    .insert(missionRunPowerContexts)
    .values({
      runId: args.runId,
      powerContextId: args.powerContextId,
      attachedAt: args.attachedAt,
    })
    .returning()
    .get();
}
