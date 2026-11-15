import type {
  EventAnalysis,
  MissionLinkState,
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
  analyses: EventAnalysis[];
  link: MissionLinkState | null;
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

function mergeAnalyses(current: EventAnalysis[], incoming: EventAnalysis[]): EventAnalysis[] {
  const byNotice = new Map<string, EventAnalysis>();
  for (const analysis of [...current, ...incoming]) {
    const previous = byNotice.get(analysis.noticeId);
    if (!previous || previous.updatedAt <= analysis.updatedAt) {
      byNotice.set(analysis.noticeId, analysis);
    }
  }
  return [...byNotice.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/**
 * Cliente WebSocket de misión: recupera snapshot al conectar y acumula novedades.
 * No inventa observaciones ni avisos: sólo refleja lo que el coordinador ya persistió.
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
    analyses: [],
    link: null,
    connected: false,
  };

  const emit = () =>
    onChange({
      ...state,
      observations: [...state.observations],
      notices: [...state.notices],
      analyses: [...state.analyses],
      link: state.link ? { ...state.link, lastKnownByRover: [...state.link.lastKnownByRover] } : null,
    });

  const applyMessage = (message: MissionWsServerMessage) => {
    if (message.type === 'snapshot') {
      state.status = message.status;
      // Conservar novedades más nuevas que un snapshot atrasado (merge por identidad).
      state.confirmedSequence = Math.max(state.confirmedSequence, message.confirmedSequence);
      state.totalSequences = message.totalSequences ?? state.totalSequences;
      state.link = message.link;
      // Fusionar con el estado vivo: un snapshot atrasado no debe borrar novedades.
      state.observations = mergeObservations(state.observations, message.observations);
      state.notices = mergeNotices(state.notices, message.notices ?? []);
      state.analyses = mergeAnalyses(state.analyses, message.analyses ?? []);
      emit();
      return;
    }
    if (message.type === 'observation') {
      state.observations = mergeObservations(state.observations, [message.observation]);
      state.confirmedSequence = Math.max(state.confirmedSequence, message.observation.sequence);
      emit();
      return;
    }
    if (message.type === 'notice') {
      state.notices = mergeNotices(state.notices, [message.notice]);
      emit();
      return;
    }
    if (message.type === 'analysis') {
      state.analyses = mergeAnalyses(state.analyses, [message.analysis]);
      emit();
      return;
    }
    if (message.type === 'link') {
      state.link = message.link;
      emit();
      return;
    }
    if (message.type === 'status') {
      state.status = message.status;
      state.confirmedSequence = message.confirmedSequence;
      state.totalSequences = message.totalSequences;
      state.link = message.link;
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
