import { and, asc, eq, inArray } from 'drizzle-orm';

import type { Db } from './index';
import { eventAnalyses } from './schema';

export type EventAnalysisRow = typeof eventAnalyses.$inferSelect;
export type NewEventAnalysisRow = typeof eventAnalyses.$inferInsert;

/**
 * Inserta el análisis pendiente del aviso. Si ya existe (cualquier estado), no duplica.
 */
export async function insertEventAnalysisIfAbsent(
  db: Db,
  row: NewEventAnalysisRow,
): Promise<EventAnalysisRow | null> {
  const inserted = await db
    .insert(eventAnalyses)
    .values(row)
    .onConflictDoNothing()
    .returning()
    .get();
  return inserted ?? null;
}

export async function findEventAnalysisByNotice(
  db: Db,
  runId: string,
  noticeId: string,
): Promise<EventAnalysisRow | undefined> {
  return db
    .select()
    .from(eventAnalyses)
    .where(and(eq(eventAnalyses.runId, runId), eq(eventAnalyses.noticeId, noticeId)))
    .get();
}

export async function findEventAnalysisById(
  db: Db,
  analysisId: string,
): Promise<EventAnalysisRow | undefined> {
  return db.select().from(eventAnalyses).where(eq(eventAnalyses.id, analysisId)).get();
}

export async function listEventAnalysesByRun(
  db: Db,
  runId: string,
): Promise<EventAnalysisRow[]> {
  return db
    .select()
    .from(eventAnalyses)
    .where(eq(eventAnalyses.runId, runId))
    .orderBy(asc(eventAnalyses.createdAt))
    .all();
}

export async function listPendingOrFailedAnalysesByRun(
  db: Db,
  runId: string,
): Promise<EventAnalysisRow[]> {
  return db
    .select()
    .from(eventAnalyses)
    .where(
      and(
        eq(eventAnalyses.runId, runId),
        inArray(eventAnalyses.status, ['pending', 'failed']),
      ),
    )
    .orderBy(asc(eventAnalyses.createdAt))
    .all();
}

/**
 * Reclama un análisis para ejecución (pending/failed → running).
 * Si otro proceso ya lo reclamó o está complete, retorna undefined.
 */
export async function claimEventAnalysis(
  db: Db,
  analysisId: string,
  updatedAt: Date,
): Promise<EventAnalysisRow | undefined> {
  const current = await findEventAnalysisById(db, analysisId);
  if (!current || (current.status !== 'pending' && current.status !== 'failed')) {
    return undefined;
  }
  return db
    .update(eventAnalyses)
    .set({
      status: 'running',
      errorJson: null,
      updatedAt,
    })
    .where(
      and(
        eq(eventAnalyses.id, analysisId),
        inArray(eventAnalyses.status, ['pending', 'failed']),
      ),
    )
    .returning()
    .get();
}

/**
 * Devuelve un análisis failed/pending a pending para reintento explícito.
 * No toca análisis complete (evita duplicar resultados terminales).
 */
export async function requeueEventAnalysis(
  db: Db,
  analysisId: string,
  updatedAt: Date,
): Promise<EventAnalysisRow | undefined> {
  return db
    .update(eventAnalyses)
    .set({
      status: 'pending',
      content: '',
      usageJson: null,
      errorJson: null,
      updatedAt,
    })
    .where(
      and(
        eq(eventAnalyses.id, analysisId),
        inArray(eventAnalyses.status, ['pending', 'failed', 'running']),
      ),
    )
    .returning()
    .get();
}

export async function updateEventAnalysis(
  db: Db,
  analysisId: string,
  patch: {
    status?: string;
    content?: string;
    provenance?: string | null;
    model?: string | null;
    usageJson?: string | null;
    errorJson?: string | null;
    powerContextId?: string | null;
    observationId?: string | null;
    updatedAt: Date;
  },
): Promise<EventAnalysisRow | undefined> {
  return db
    .update(eventAnalyses)
    .set(patch)
    .where(eq(eventAnalyses.id, analysisId))
    .returning()
    .get();
}
