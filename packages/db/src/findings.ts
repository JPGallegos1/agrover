import { and, asc, eq } from 'drizzle-orm';

import type { Db } from './index';
import { findings } from './schema';

export type FindingRow = typeof findings.$inferSelect;
export type NewFindingRow = typeof findings.$inferInsert;

/**
 * Inserta un aviso (hallazgo/contingencia) con identidad estable.
 * Si ya existe el mismo id, no duplica: retorna null.
 */
export async function insertFindingIfAbsent(
  db: Db,
  row: NewFindingRow,
): Promise<FindingRow | null> {
  const inserted = await db.insert(findings).values(row).onConflictDoNothing().returning().get();
  return inserted ?? null;
}

export async function listFindingsByRun(db: Db, runId: string): Promise<FindingRow[]> {
  return db
    .select()
    .from(findings)
    .where(eq(findings.runId, runId))
    .orderBy(asc(findings.createdAt))
    .all();
}

export async function findFindingById(
  db: Db,
  runId: string,
  noticeId: string,
): Promise<FindingRow | undefined> {
  return db
    .select()
    .from(findings)
    .where(and(eq(findings.runId, runId), eq(findings.id, noticeId)))
    .get();
}
