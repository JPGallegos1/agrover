import { and, desc, eq } from 'drizzle-orm';

import type { Db } from './index';
import { missionRunPowerContexts, powerContexts } from './schema';

export type PowerContextRow = typeof powerContexts.$inferSelect;
export type NewPowerContextRow = typeof powerContexts.$inferInsert;
export type MissionRunPowerContextRow = typeof missionRunPowerContexts.$inferSelect;

/** Último snapshot `ready` reutilizable para una clave de zona/período. */
export async function findReusableReadyPowerContext(
  db: Db,
  cacheKey: string,
): Promise<PowerContextRow | undefined> {
  return db
    .select()
    .from(powerContexts)
    .where(and(eq(powerContexts.cacheKey, cacheKey), eq(powerContexts.status, 'ready')))
    .orderBy(desc(powerContexts.queriedAt))
    .get();
}

export async function findPowerContextById(
  db: Db,
  contextId: string,
): Promise<PowerContextRow | undefined> {
  return db.select().from(powerContexts).where(eq(powerContexts.id, contextId)).get();
}

/** Inserta un snapshot nuevo. Los snapshots son inmutables tras crearse. */
export async function insertPowerContext(
  db: Db,
  row: NewPowerContextRow,
): Promise<PowerContextRow> {
  return db.insert(powerContexts).values(row).returning().get();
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
 * Conflict-safe: si otra solicitud ya asoció la ejecución, conserva esa asociación.
 */
export async function attachPowerContextToRun(
  db: Db,
  args: { runId: string; powerContextId: string; attachedAt: Date },
): Promise<{ link: MissionRunPowerContextRow; context: PowerContextRow }> {
  await db
    .insert(missionRunPowerContexts)
    .values({
      runId: args.runId,
      powerContextId: args.powerContextId,
      attachedAt: args.attachedAt,
    })
    .onConflictDoNothing()
    .returning()
    .get();

  const link = await db
    .select()
    .from(missionRunPowerContexts)
    .where(eq(missionRunPowerContexts.runId, args.runId))
    .get();
  if (!link) {
    throw new Error(`No se pudo asociar el contexto POWER a la ejecución ${args.runId}`);
  }

  const context = await findPowerContextById(db, link.powerContextId);
  if (!context) {
    throw new Error(`Contexto POWER ${link.powerContextId} no encontrado tras asociar`);
  }

  return { link, context };
}
