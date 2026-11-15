import type { MissionWsServerMessage } from '@agrover/contracts';

import { missionWebSocketUrl } from './api';
import {
  applyMissionLiveMessage,
  createEmptyMissionLiveState,
  type MissionLiveState,
} from './mission-live-state';

export type { MissionLiveState } from './mission-live-state';
export {
  applyMissionLiveMessage,
  createEmptyMissionLiveState,
  shouldAcceptMissionStatus,
} from './mission-live-state';

export type MissionLiveListener = (state: MissionLiveState) => void;

/**
 * Cliente WebSocket de misión: recupera snapshot al conectar y acumula novedades.
 * No inventa observaciones ni avisos: sólo refleja lo que el coordinador ya persistió.
 * Tras `close()`, ignora open/message/close encolados para no mezclar ejecuciones.
 * Link/status respetan watermark por secuencia (start repetido / snapshot viejo no pisan).
 */
export function connectMissionSocket(
  runId: string,
  onChange: MissionLiveListener,
): { close: () => void } {
  let closed = false;
  let socket: WebSocket | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined;

  const state = createEmptyMissionLiveState();

  const emit = () => {
    if (closed) {
      return;
    }
    onChange({
      ...state,
      observations: [...state.observations],
      notices: [...state.notices],
      link: state.link
        ? { ...state.link, lastKnownByRover: [...state.link.lastKnownByRover] }
        : null,
    });
  };

  const applyMessage = (message: MissionWsServerMessage) => {
    if (closed) {
      return;
    }
    applyMissionLiveMessage(state, message, runId);
    emit();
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
