import { and, asc, eq, gt } from 'drizzle-orm';

import type { Db } from './index';
import { observations } from './schema';

export type ObservationRow = typeof observations.$inferSelect;
export type NewObservationRow = typeof observations.$inferInsert;

/**
 * Inserta una observación con identidad estable.
 * Si ya existe (mismo id o mismo runId+sequence), no duplica: retorna null.
 */
export async function insertObservationIfAbsent(
  db: Db,
  row: NewObservationRow,
): Promise<ObservationRow | null> {
  const inserted = await db.insert(observations).values(row).onConflictDoNothing().returning().get();
  return inserted ?? null;
}

export async function listObservationsByRun(
  db: Db,
  runId: string,
  afterSequence = 0,
): Promise<ObservationRow[]> {
  return db
    .select()
    .from(observations)
    .where(and(eq(observations.runId, runId), gt(observations.sequence, afterSequence)))
    .orderBy(asc(observations.sequence))
    .all();
}

export async function countObservationsByRun(db: Db, runId: string): Promise<number> {
  const rows = await db.select({ sequence: observations.sequence }).from(observations).where(eq(observations.runId, runId)).all();
  return rows.length;
}
