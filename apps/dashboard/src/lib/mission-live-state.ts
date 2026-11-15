import type {
  MissionLinkState,
  MissionNotice,
  MissionObservation,
  MissionRunStatus,
  MissionWsServerMessage,
} from '@agrover/contracts';
import { isSnapshotMetaStale, shouldReplaceLink } from '@agrover/contracts';

export interface MissionLiveState {
  status: MissionRunStatus | null;
  confirmedSequence: number;
  totalSequences: number | null;
  observations: MissionObservation[];
  notices: MissionNotice[];
  link: MissionLinkState | null;
  connected: boolean;
}

/** Orden monótono del ciclo de vida; el estado vivo sólo avanza. */
const STATUS_RANK: Record<MissionRunStatus, number> = {
  pending: 0,
  paused: 1,
  running: 2,
  completed: 3,
  failed: 3,
};

/**
 * Acepta status entrante sólo si no regresa ciclo de vida ni cursor.
 * Un snapshot atrasado (secuencia o estado anterior) no pisa el estado actual.
 */
export function shouldAcceptMissionStatus(
  current: MissionRunStatus | null,
  incoming: MissionRunStatus,
  currentSequence = 0,
  incomingSequence = 0,
): boolean {
  if (current === null) {
    return true;
  }
  if (STATUS_RANK[incoming] < STATUS_RANK[current]) {
    return false;
  }
  if (incomingSequence < currentSequence) {
    return false;
  }
  // Empate de secuencia: no pisar el status vivo (p. ej. start repetido).
  if (incomingSequence === currentSequence && current !== null) {
    return STATUS_RANK[incoming] > STATUS_RANK[current];
  }
  return true;
}

export function mergeObservations(
  current: MissionObservation[],
  incoming: MissionObservation[],
): MissionObservation[] {
  const bySequence = new Map<number, MissionObservation>();
  for (const observation of current) {
    bySequence.set(observation.sequence, observation);
  }
  for (const observation of incoming) {
    bySequence.set(observation.sequence, observation);
  }
  return [...bySequence.values()].sort((a, b) => a.sequence - b.sequence);
}

export function mergeNotices(current: MissionNotice[], incoming: MissionNotice[]): MissionNotice[] {
  const byId = new Map<string, MissionNotice>();
  for (const notice of current) {
    byId.set(notice.noticeId, notice);
  }
  for (const notice of incoming) {
    byId.set(notice.noticeId, notice);
  }
  return [...byId.values()].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
}

/**
 * Aplica un mensaje del coordinador al estado vivo de la sesión.
 * Puro: usable en tests para reproducir carreras hello/start/snapshot y link.
 */
export function applyMissionLiveMessage(
  state: MissionLiveState,
  message: MissionWsServerMessage,
  runId: string,
): MissionLiveState {
  if (message.type === 'snapshot') {
    state.observations = mergeObservations(
      state.observations,
      message.observations.filter((item) => item.runId === runId),
    );
    state.notices = mergeNotices(
      state.notices,
      (message.notices ?? []).filter((item) => item.runId === runId),
    );

    const staleMeta = isSnapshotMetaStale(
      { confirmedSequence: state.confirmedSequence, link: state.link },
      { confirmedSequence: message.confirmedSequence, link: message.link },
    );

    if (!staleMeta) {
      if (
        shouldAcceptMissionStatus(
          state.status,
          message.status,
          state.confirmedSequence,
          message.confirmedSequence,
        )
      ) {
        state.status = message.status;
      }
      if (shouldReplaceLink(state.link, message.link)) {
        state.link = message.link;
      }
    }

    state.confirmedSequence = Math.max(state.confirmedSequence, message.confirmedSequence);
    if (message.totalSequences != null) {
      state.totalSequences = message.totalSequences;
    }
    return state;
  }

  if (message.type === 'observation') {
    if (message.observation.runId !== runId) {
      return state;
    }
    state.observations = mergeObservations(state.observations, [message.observation]);
    state.confirmedSequence = Math.max(state.confirmedSequence, message.observation.sequence);
    return state;
  }

  if (message.type === 'notice') {
    if (message.notice.runId !== runId) {
      return state;
    }
    state.notices = mergeNotices(state.notices, [message.notice]);
    return state;
  }

  if (message.type === 'link') {
    if (shouldReplaceLink(state.link, message.link)) {
      state.link = message.link;
    }
    return state;
  }

  if (message.type === 'status') {
    if (
      shouldAcceptMissionStatus(
        state.status,
        message.status,
        state.confirmedSequence,
        message.confirmedSequence,
      )
    ) {
      state.status = message.status;
    }
    // Start repetido / misma secuencia: no reemplazar link (preserva recepción/ubicación).
    if (shouldReplaceLink(state.link, message.link)) {
      state.link = message.link;
    }
    state.confirmedSequence = Math.max(state.confirmedSequence, message.confirmedSequence);
    if (message.totalSequences != null) {
      state.totalSequences = message.totalSequences;
    }
  }

  return state;
}

export function createEmptyMissionLiveState(): MissionLiveState {
  return {
    status: null,
    confirmedSequence: 0,
    totalSequences: null,
    observations: [],
    notices: [],
    link: null,
    connected: false,
  };
}
