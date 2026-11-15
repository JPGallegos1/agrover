import type { MissionObservation, MissionRunStatus, MissionWsServerMessage } from '@agrover/contracts';

import { missionWebSocketUrl } from './api';

export interface MissionLiveState {
  status: MissionRunStatus | null;
  confirmedSequence: number;
  totalSequences: number | null;
  observations: MissionObservation[];
  connected: boolean;
}

export type MissionLiveListener = (state: MissionLiveState) => void;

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

/**
 * Cliente WebSocket de misión: recupera snapshot al conectar y acumula novedades por secuencia.
 * No inventa observaciones: sólo refleja lo que el coordinador ya persistió.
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
    connected: false,
  };

  const emit = () => onChange({ ...state, observations: [...state.observations] });

  const applyMessage = (message: MissionWsServerMessage) => {
    if (message.type === 'snapshot') {
      state.status = message.status;
      state.confirmedSequence = message.confirmedSequence;
      state.totalSequences = message.totalSequences;
      state.observations = mergeObservations(state.observations, message.observations);
      emit();
      return;
    }
    if (message.type === 'observation') {
      state.observations = mergeObservations(state.observations, [message.observation]);
      state.confirmedSequence = Math.max(state.confirmedSequence, message.observation.sequence);
      emit();
      return;
    }
    if (message.type === 'status') {
      state.status = message.status;
      state.confirmedSequence = message.confirmedSequence;
      state.totalSequences = message.totalSequences;
      emit();
    }
  };

  const connect = () => {
    if (closed) {
      return;
    }
    socket = new WebSocket(missionWebSocketUrl(runId));
    socket.addEventListener('open', () => {
      state.connected = true;
      emit();
      socket?.send(JSON.stringify({ type: 'hello', afterSequence: 0 }));
    });
    socket.addEventListener('message', (event) => {
      if (typeof event.data !== 'string') {
        return;
      }
      try {
        applyMessage(JSON.parse(event.data) as MissionWsServerMessage);
      } catch {
        // ignorar frames no JSON
      }
    });
    socket.addEventListener('close', () => {
      state.connected = false;
      emit();
      if (!closed) {
        reconnectTimer = setTimeout(connect, 1_200);
      }
    });
    socket.addEventListener('error', () => {
      socket?.close();
    });
  };

  connect();

  return {
    close: () => {
      closed = true;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
      }
      socket?.close();
    },
  };
}
