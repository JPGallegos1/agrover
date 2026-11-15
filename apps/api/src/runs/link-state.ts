import type {
  LastKnownRoverFix,
  MissionAvailableContext,
  MissionLinkState,
  MissionObservation,
  PowerRegionalContext,
  RoverLinkStatus,
} from '@agrover/contracts';
import type { MissionRunRow, ObservationRow } from '@agrover/db';

import { PLATFORM_RECEIVED_ONLY_NOTE } from '../simulation/demo-link';
import { rowToMissionObservation } from './serialize';

function isRoverLinkStatus(value: string | null | undefined): value is RoverLinkStatus {
  return value === 'connected' || value === 'disconnected';
}

export function lastKnownFixesFromObservations(
  observations: MissionObservation[],
): LastKnownRoverFix[] {
  const latest = new Map<string, MissionObservation>();
  for (const observation of observations) {
    const previous = latest.get(observation.roverId);
    if (!previous || observation.sequence > previous.sequence) {
      latest.set(observation.roverId, observation);
    }
  }
  return [...latest.values()].map((observation) => ({
    roverId: observation.roverId,
    roverLabel: observation.payload.roverLabel,
    position: { ...observation.payload.position },
    capturedAt: observation.capturedAt,
    receivedAt: observation.receivedAt,
    sequence: observation.sequence,
  }));
}

/**
 * Construye el estado público del enlace a partir del registro canónico y lo ya recibido.
 * No incluye el contenido de capturas pendientes.
 */
export function buildMissionLinkState(
  row: MissionRunRow,
  receivedObservations: MissionObservation[],
  nowMs = Date.now(),
): MissionLinkState {
  const status: RoverLinkStatus = isRoverLinkStatus(row.linkStatus) ? row.linkStatus : 'connected';
  const confirmedSequence = row.confirmedSequence ?? 0;
  const sourceSequence = row.sourceSequence ?? confirmedSequence;
  const lastReceivedAt = row.lastReceivedAt ? row.lastReceivedAt.toISOString() : null;
  const lastReceivedAgeMs =
    row.lastReceivedAt != null ? Math.max(0, nowMs - row.lastReceivedAt.getTime()) : null;

  return {
    status,
    lastReceivedAt,
    lastReceivedAgeMs,
    lastKnownByRover: lastKnownFixesFromObservations(receivedObservations),
    pendingCaptureCount: Math.max(0, sourceSequence - confirmedSequence),
    sourceSequence,
  };
}

export function buildMissionLinkStateFromRows(
  row: MissionRunRow,
  observationRows: ObservationRow[],
  nowMs = Date.now(),
): MissionLinkState {
  return buildMissionLinkState(row, observationRows.map(rowToMissionObservation), nowMs);
}

function runStatusFromRow(status: string): MissionAvailableContext['runStatus'] {
  if (
    status === 'pending' ||
    status === 'running' ||
    status === 'paused' ||
    status === 'completed' ||
    status === 'failed'
  ) {
    return status;
  }
  return 'pending';
}

export function buildAvailableContext(args: {
  row: MissionRunRow;
  observations: MissionObservation[];
  noticeIds: string[];
  power: PowerRegionalContext | null;
  nowMs?: number;
}): MissionAvailableContext {
  const link = buildMissionLinkState(args.row, args.observations, args.nowMs);
  return {
    runId: args.row.id,
    availability: 'platform_received_only',
    runStatus: runStatusFromRow(args.row.status),
    link,
    confirmedSequence: args.row.confirmedSequence ?? 0,
    totalSequences: args.row.totalSequences ?? null,
    observationIds: args.observations.map((item) => item.observationId),
    noticeIds: args.noticeIds,
    power: args.power,
    note: PLATFORM_RECEIVED_ONLY_NOTE,
  };
}
