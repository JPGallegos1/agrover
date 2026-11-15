import { desc, eq } from 'drizzle-orm';

import type { Db } from './index';
import { missionRuns } from './schema';

export type MissionRunRecord = typeof missionRuns.$inferSelect;

export async function insertMissionRun(
  db: Db,
  values: { id: string; scenarioKey: string; status: string; now: Date },
): Promise<MissionRunRecord> {
  const [row] = await db
    .insert(missionRuns)
    .values({
      id: values.id,
      scenarioKey: values.scenarioKey,
      status: values.status,
      createdAt: values.now,
      updatedAt: values.now,
    })
    .returning();
  if (!row) {
    throw new Error('D1 no devolvió la ejecución insertada');
  }
  return row;
}

export async function findMissionRun(db: Db, id: string): Promise<MissionRunRecord | undefined> {
  const [row] = await db.select().from(missionRuns).where(eq(missionRuns.id, id)).limit(1);
  return row;
}

export function listRecentMissionRuns(db: Db, limit: number): Promise<MissionRunRecord[]> {
  return db.select().from(missionRuns).orderBy(desc(missionRuns.createdAt)).limit(limit);
}
