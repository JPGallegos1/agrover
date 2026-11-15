import type {
  MissionObservation,
  MissionRunDetail,
  MissionRunStatus,
  RepresentedRover,
  RoverSamplePayload,
  ScenarioContext,
} from '@agrover/contracts';
import type { MissionRunRow, ObservationRow } from '@agrover/db';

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
    confirmedSequence: row.confirmedSequence ?? 0,
    totalSequences: row.totalSequences ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function rowToMissionObservation(row: ObservationRow): MissionObservation {
  const payload = JSON.parse(row.payloadJson) as RoverSamplePayload;
  return {
    observationId: row.id,
    runId: row.runId,
    sequence: row.sequence,
    roverId: payload.roverId,
    capturedAt: row.capturedAt.toISOString(),
    receivedAt: (row.receivedAt ?? row.capturedAt).toISOString(),
    payload,
  };
}
