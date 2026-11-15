import type { MissionRunDetail, MissionRunStatus, RepresentedRover, ScenarioContext } from '@agrover/contracts';
import type { MissionRunRow } from '@agrover/db';

function isMissionRunStatus(value: string): value is MissionRunStatus {
  return (
    value === 'pending' ||
    value === 'running' ||
    value === 'paused' ||
    value === 'completed' ||
    value === 'failed'
  );
}

export function rowToMissionRunDetail(row: MissionRunRow): MissionRunDetail {
  const scenario = JSON.parse(row.scenarioJson) as ScenarioContext;
  const rovers = JSON.parse(row.roversJson) as RepresentedRover[];
  const status = isMissionRunStatus(row.status) ? row.status : 'pending';

  return {
    runId: row.id,
    status,
    scenario,
    rovers,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
