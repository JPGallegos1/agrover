import type {
  MissionNotice,
  MissionObservation,
  MissionRunStatus,
  MissionWsServerMessage,
} from '@agrover/contracts';

import { missionWebSocketUrl } from './api';

export interface MissionLiveState {
  status: MissionRunStatus | null;
  confirmedSequence: number;
  totalSequences: number | null;
  observations: MissionObservation[];
  notices: MissionNotice[];
  connected: boolean;
}

export type MissionLiveListener = (state: MissionLiveState) => void;

/** Orden monótono del ciclo de vida; evita que un snapshot atrasado restaure pending. */
const STATUS_RANK: Record<MissionRunStatus, number> = {
  pending: 0,
  paused: 1,
  running: 2,
  completed: 3,
  failed: 3,
};

/**
 * Acepta status entrante sólo si no regresa el ciclo de vida.
 * Un hello/snapshot que leyó pending no puede pisar un broadcast running/completed.
 */
export function shouldAcceptMissionStatus(
  current: MissionRunStatus | null,
  incoming: MissionRunStatus,
): boolean {
  if (current === null) {
    return true;
  }
  return STATUS_RANK[incoming] >= STATUS_RANK[current];
}

function mergeObservations(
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

function mergeNotices(current: MissionNotice[], incoming: MissionNotice[]): MissionNotice[] {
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
 * Cliente WebSocket de misión: recupera snapshot al conectar y acumula novedades.
 * No inventa observaciones ni avisos: sólo refleja lo que el coordinador ya persistió.
 * Tras `close()`, ignora open/message/close encolados para no mezclar ejecuciones.
 */
export function connectMissionSocket(
  runId: string,
  onChange: MissionLiveListener,
): { close: () => void } {
  let closed = false;
  let socket: WebSocket | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined;

  const state: MissionLiveState = {
    status: null,
    confirmedSequence: 0,
    totalSequences: null,
    observations: [],
    notices: [],
    connected: false,
  };

  const emit = () => {
    if (closed) {
      return;
    }
    onChange({
      ...state,
      observations: [...state.observations],
      notices: [...state.notices],
    });
  };

  const applyMessage = (message: MissionWsServerMessage) => {
    if (closed) {
      return;
    }
    if (message.type === 'snapshot') {
      if (shouldAcceptMissionStatus(state.status, message.status)) {
        state.status = message.status;
      }
      state.confirmedSequence = Math.max(state.confirmedSequence, message.confirmedSequence);
      if (message.totalSequences != null) {
        state.totalSequences = message.totalSequences;
      }
      // Merge: un snapshot atrasado no borra novedades ya acumuladas en esta sesión.
      state.observations = mergeObservations(
        state.observations,
        message.observations.filter((item) => item.runId === runId),
      );
      state.notices = mergeNotices(
        state.notices,
        (message.notices ?? []).filter((item) => item.runId === runId),
      );
      emit();
      return;
    }
    if (message.type === 'observation') {
      if (message.observation.runId !== runId) {
        return;
      }
      state.observations = mergeObservations(state.observations, [message.observation]);
      state.confirmedSequence = Math.max(state.confirmedSequence, message.observation.sequence);
      emit();
      return;
    }
    if (message.type === 'notice') {
      if (message.notice.runId !== runId) {
        return;
      }
      state.notices = mergeNotices(state.notices, [message.notice]);
      emit();
      return;
    }
    if (message.type === 'status') {
      if (shouldAcceptMissionStatus(state.status, message.status)) {
        state.status = message.status;
      }
      state.confirmedSequence = Math.max(state.confirmedSequence, message.confirmedSequence);
      if (message.totalSequences != null) {
        state.totalSequences = message.totalSequences;
      }
      emit();
    }
  };

  const connect = () => {
    if (closed) {
      return;
    }
    socket = new WebSocket(missionWebSocketUrl(runId));
    socket.addEventListener('open', () => {
      if (closed) {
        return;
      }
      state.connected = true;
      emit();
      socket?.send(JSON.stringify({ type: 'hello', afterSequence: 0 }));
    });
    socket.addEventListener('message', (event) => {
      if (closed || typeof event.data !== 'string') {
        return;
      }
      try {
        applyMessage(JSON.parse(event.data) as MissionWsServerMessage);
      } catch {
        // ignorar frames no JSON
      }
    });
    socket.addEventListener('close', () => {
      if (closed) {
        return;
      }
      state.connected = false;
      emit();
      reconnectTimer = setTimeout(connect, 1_200);
    });
    socket.addEventListener('error', () => {
      if (closed) {
        return;
      }
      socket?.close();
    });
  };

  connect();

  return {
    close: () => {
      closed = true;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = undefined;
      }
      const active = socket;
      socket = null;
      try {
        active?.close();
      } catch {
        // ya cerrado
      }
    },
  };
}
