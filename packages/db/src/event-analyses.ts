import { and, asc, eq, inArray, lte, or } from 'drizzle-orm';

import type { Db } from './index';
import { eventAnalyses } from './schema';

export type EventAnalysisRow = typeof eventAnalyses.$inferSelect;
export type NewEventAnalysisRow = typeof eventAnalyses.$inferInsert;

/** Lease del claim `running`: pasado ese tiempo otro proceso puede reclamarlo. */
export const EVENT_ANALYSIS_LEASE_MS = 60_000;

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

export function isEventAnalysisLeaseExpired(
  row: Pick<EventAnalysisRow, 'status' | 'updatedAt'>,
  now: Date,
  leaseMs = EVENT_ANALYSIS_LEASE_MS,
): boolean {
  if (row.status !== 'running') {
    return false;
  }
  return now.getTime() - row.updatedAt.getTime() >= leaseMs;
}

/**
 * Reclama un análisis para un intento concreto (pending/failed, o running con lease vencido).
 * No libera un claim activo fresco: evita dos escritores terminales del mismo aviso.
 */
export async function claimEventAnalysis(
  db: Db,
  analysisId: string,
  attemptId: string,
  updatedAt: Date,
  leaseMs = EVENT_ANALYSIS_LEASE_MS,
): Promise<EventAnalysisRow | undefined> {
  const current = await findEventAnalysisById(db, analysisId);
  if (!current || current.status === 'complete') {
    return undefined;
  }
  if (current.status === 'running' && !isEventAnalysisLeaseExpired(current, updatedAt, leaseMs)) {
    return undefined;
  }

  // `lte` alinea el predicado SQL con isEventAnalysisLeaseExpired (`>= leaseMs`).
  const leaseCutoff = new Date(updatedAt.getTime() - leaseMs);
  return db
    .update(eventAnalyses)
    .set({
      status: 'running',
      attemptId,
      content: '',
      usageJson: null,
      errorJson: null,
      updatedAt,
    })
    .where(
      and(
        eq(eventAnalyses.id, analysisId),
        or(
          inArray(eventAnalyses.status, ['pending', 'failed']),
          and(eq(eventAnalyses.status, 'running'), lte(eventAnalyses.updatedAt, leaseCutoff)),
        ),
      ),
    )
    .returning()
    .get();
}

/**
 * Prepara reintento explícito: sólo pending/failed (o running con lease vencido).
 * No toca complete ni running activo.
 */
export async function requeueEventAnalysis(
  db: Db,
  analysisId: string,
  updatedAt: Date,
  leaseMs = EVENT_ANALYSIS_LEASE_MS,
): Promise<EventAnalysisRow | undefined> {
  const leaseCutoff = new Date(updatedAt.getTime() - leaseMs);
  return db
    .update(eventAnalyses)
    .set({
      status: 'pending',
      attemptId: null,
      content: '',
      usageJson: null,
      errorJson: null,
      updatedAt,
    })
    .where(
      and(
        eq(eventAnalyses.id, analysisId),
        or(
          inArray(eventAnalyses.status, ['pending', 'failed']),
          and(eq(eventAnalyses.status, 'running'), lte(eventAnalyses.updatedAt, leaseCutoff)),
        ),
      ),
    )
    .returning()
    .get();
}

/**
 * Escritura terminal condicionada al dueño del intento (evita sobrescrituras competidoras).
 */
export async function completeEventAnalysisAttempt(
  db: Db,
  analysisId: string,
  attemptId: string,
  patch: {
    status: 'complete' | 'failed';
    content?: string;
    provenance?: string | null;
    model?: string | null;
    usageJson?: string | null;
    errorJson?: string | null;
    updatedAt: Date;
  },
): Promise<EventAnalysisRow | undefined> {
  return db
    .update(eventAnalyses)
    .set(patch)
    .where(
      and(
        eq(eventAnalyses.id, analysisId),
        eq(eventAnalyses.attemptId, attemptId),
        eq(eventAnalyses.status, 'running'),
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
    attemptId?: string | null;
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
