import { eq } from 'drizzle-orm';

import type { Db } from './index';
import { missionRuns } from './schema';

export type MissionRunRow = typeof missionRuns.$inferSelect;
export type NewMissionRunRow = typeof missionRuns.$inferInsert;

export async function insertMissionRun(db: Db, row: NewMissionRunRow): Promise<MissionRunRow> {
  const inserted = await db.insert(missionRuns).values(row).returning().get();
  if (!inserted) {
    throw new Error('Could not insert the mission run into D1');
  }
  return inserted;
}

export async function findMissionRunById(db: Db, runId: string): Promise<MissionRunRow | undefined> {
  return db.select().from(missionRuns).where(eq(missionRuns.id, runId)).get();
}
