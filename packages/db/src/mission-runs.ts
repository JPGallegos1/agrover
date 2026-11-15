import { eq } from 'drizzle-orm';

import type { Db } from './index';
import { missionRuns } from './schema';

export type MissionRunRow = typeof missionRuns.$inferSelect;
export type NewMissionRunRow = typeof missionRuns.$inferInsert;

export async function insertMissionRun(db: Db, row: NewMissionRunRow): Promise<MissionRunRow> {
  const inserted = await db.insert(missionRuns).values(row).returning().get();
  if (!inserted) {
    throw new Error('No se pudo insertar la ejecución en D1');
  }
  return inserted;
}

export async function findMissionRunById(db: Db, runId: string): Promise<MissionRunRow | undefined> {
  return db.select().from(missionRuns).where(eq(missionRuns.id, runId)).get();
}

export async function updateMissionRunLifecycle(
  db: Db,
  runId: string,
  patch: {
    status: string;
    confirmedSequence?: number;
    totalSequences?: number | null;
    updatedAt: Date;
  },
): Promise<MissionRunRow | undefined> {
  const values: Partial<NewMissionRunRow> = {
    status: patch.status,
    updatedAt: patch.updatedAt,
  };
  if (patch.confirmedSequence !== undefined) {
    values.confirmedSequence = patch.confirmedSequence;
  }
  if (patch.totalSequences !== undefined) {
    values.totalSequences = patch.totalSequences;
  }
  return db.update(missionRuns).set(values).where(eq(missionRuns.id, runId)).returning().get();
}

export async function updateMissionRunCursor(
  db: Db,
  runId: string,
  confirmedSequence: number,
  updatedAt: Date,
  status?: string,
): Promise<MissionRunRow | undefined> {
  const values: Partial<NewMissionRunRow> = {
    confirmedSequence,
    updatedAt,
  };
  if (status !== undefined) {
    values.status = status;
  }
  return db.update(missionRuns).set(values).where(eq(missionRuns.id, runId)).returning().get();
}

/** Actualiza el estado de enlace rover↔plataforma y el cursor de captura en fuente. */
export async function updateMissionRunLinkState(
  db: Db,
  runId: string,
  patch: {
    linkStatus: string;
    sourceSequence: number;
    lastReceivedAt?: Date | null;
    confirmedSequence?: number;
    status?: string;
    updatedAt: Date;
  },
): Promise<MissionRunRow | undefined> {
  const values: Partial<NewMissionRunRow> = {
    linkStatus: patch.linkStatus,
    sourceSequence: patch.sourceSequence,
    updatedAt: patch.updatedAt,
  };
  if (patch.lastReceivedAt !== undefined) {
    values.lastReceivedAt = patch.lastReceivedAt;
  }
  if (patch.confirmedSequence !== undefined) {
    values.confirmedSequence = patch.confirmedSequence;
  }
  if (patch.status !== undefined) {
    values.status = patch.status;
  }
  return db.update(missionRuns).set(values).where(eq(missionRuns.id, runId)).returning().get();
}
