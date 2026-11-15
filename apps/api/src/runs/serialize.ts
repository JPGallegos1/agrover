import type {
  MissionLinkState,
  MissionNotice,
  MissionNoticeKind,
  MissionObservation,
  MissionRunDetail,
  MissionRunStatus,
  NoticeRecipient,
  RepresentedRover,
  RoverSamplePayload,
  ScenarioContext,
} from '@agrover/contracts';
import type { FindingRow, MissionRunRow, ObservationRow } from '@agrover/db';

import { buildMissionLinkState } from './link-state';

function isMissionRunStatus(value: string): value is MissionRunStatus {
  return (
    value === 'pending' ||
    value === 'running' ||
    value === 'paused' ||
    value === 'completed' ||
    value === 'failed'
  );
}

function isMissionNoticeKind(value: string): value is MissionNoticeKind {
  return value === 'visible_damage_indication' || value === 'technical_contingency';
}

function isNoticeRecipient(value: string): value is NoticeRecipient {
  return value === 'agronomist' || value === 'operations';
}

export function rowToMissionRunDetail(
  row: MissionRunRow,
  link?: MissionLinkState,
): MissionRunDetail {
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
    link: link ?? buildMissionLinkState(row, []),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function rowToMissionObservation(row: ObservationRow): MissionObservation {
  const payload = JSON.parse(row.payloadJson) as RoverSamplePayload;
  const delayedDelivery = payload.delayedDelivery === true;
  return {
    observationId: row.id,
    runId: row.runId,
    sequence: row.sequence,
    roverId: payload.roverId,
    capturedAt: row.capturedAt.toISOString(),
    receivedAt: (row.receivedAt ?? row.capturedAt).toISOString(),
    delayedDelivery,
    payload: {
      ...payload,
      delayedDelivery,
    },
  };
}

export function rowToMissionNotice(row: FindingRow): MissionNotice {
  const payload = JSON.parse(row.payloadJson) as MissionNotice;
  const kind = isMissionNoticeKind(row.kind)
    ? row.kind
    : isMissionNoticeKind(payload.kind)
      ? payload.kind
      : 'visible_damage_indication';
  const recipient = isNoticeRecipient(payload.recipient)
    ? payload.recipient
    : kind === 'technical_contingency'
      ? 'operations'
      : 'agronomist';

  return {
    ...payload,
    noticeId: row.id,
    runId: row.runId,
    kind,
    recipient,
    delayedDelivery: payload.delayedDelivery === true,
    observationId: row.observationId ?? payload.observationId ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}
