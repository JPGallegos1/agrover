import type {
  GetMissionConversationResponse,
  MissionLinkState,
  MissionNotice,
  MissionObservation,
} from '@agrover/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WhatsAppSimulated } from './WhatsAppSimulated';

const fetchMissionConversation = vi.fn();
const postConversationMessageStream = vi.fn();

vi.mock('../lib/api', async () => {
  const actual = await vi.importActual<typeof import('../lib/api')>('../lib/api');
  return {
    ...actual,
    fetchMissionConversation: (...args: unknown[]) => fetchMissionConversation(...args),
    postConversationMessageStream: (...args: unknown[]) => postConversationMessageStream(...args),
  };
});

function sampleNotice(overrides: Partial<MissionNotice> = {}): MissionNotice {
  return {
    noticeId: 'notice:run:visible-damage-01',
    runId: 'run-ui',
    kind: 'visible_damage_indication',
    recipient: 'agronomist',
    title: 'Indicio de daño visible para revisión',
    alertReason: 'Alteración foliar en el sector norte',
    presentationNote: 'No es una especie identificada',
    roverId: 'tatu-1',
    roverLabel: 'T.A.T.U. 1',
    position: { latitude: -32.9, longitude: -60.7 },
    occurredAt: '2026-11-15T10:00:00.000Z',
    createdAt: '2026-11-15T10:05:00.000Z',
    observationId: 'obs:1',
    evidence: null,
    associatedMeasurements: [],
    measurementsAssociationNote: 'notas',
    serviceEffect: null,
    ...overrides,
  };
}

function sampleObservation(overrides: Partial<MissionObservation> = {}): MissionObservation {
  return {
    observationId: 'obs:1',
    runId: 'run-ui',
    sequence: 1,
    roverId: 'tatu-1',
    capturedAt: '2026-11-15T10:00:00.000Z',
    receivedAt: '2026-11-15T10:05:00.000Z',
    delayedDelivery: true,
    payload: {
      kind: 'rover_sample',
      provenance: 'synthetic',
      roverId: 'tatu-1',
      roverLabel: 'T.A.T.U. 1',
      position: { latitude: -32.9, longitude: -60.7 },
      batteryPercent: 80,
      roverStatus: 'active',
      measurements: [],
      simulatedAt: '2026-11-15T10:00:00.000Z',
      stepIndex: 0,
    },
    ...overrides,
  };
}

function connectedLink(): MissionLinkState {
  return {
    status: 'connected',
    lastReceivedAt: '2026-11-15T10:05:00.000Z',
    lastReceivedAgeMs: 1_000,
    lastKnownByRover: [],
    pendingCaptureCount: 0,
    sourceSequence: 2,
  };
}

function disconnectedLink(): MissionLinkState {
  return {
    ...connectedLink(),
    status: 'disconnected',
    pendingCaptureCount: 1,
  };
}

function emptyConversation(): GetMissionConversationResponse {
  return {
    conversation: {
      conversationId: 'conv-wa-1',
      runId: 'run-ui',
      channel: 'whatsapp_simulated',
      createdAt: '2026-11-15T09:00:00.000Z',
      updatedAt: '2026-11-15T09:00:00.000Z',
      messages: [],
    },
    openaiConfigured: true,
    model: 'gpt-6-luna',
  };
}

function sseBody(events: unknown[]): Response {
  const payload = events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join('');
  return new Response(payload, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

function renderWhatsApp(props: {
  notices?: MissionNotice[];
  observations?: MissionObservation[];
  link?: MissionLinkState | null;
}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <WhatsAppSimulated
        runId="run-ui"
        notices={props.notices ?? []}
        observations={props.observations ?? []}
        link={props.link ?? connectedLink()}
      />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('WhatsAppSimulated UI journey', () => {
  it('es alcanzable: disclaimer, destinatarios y demora visibles en el panel', async () => {
    fetchMissionConversation.mockResolvedValue(emptyConversation());

    const contingency = sampleNotice({
      noticeId: 'notice:run:technical-contingency-01',
      kind: 'technical_contingency',
      recipient: 'operations',
      title: 'Contingencia técnica',
      alertReason: 'Batería crítica',
      observationId: null,
      serviceEffect: {
        kind: 'pending_sector',
        summary: 'Sector pendiente de inspección',
        pendingSectorLabel: 'Norte',
      },
    });

    renderWhatsApp({
      notices: [sampleNotice(), contingency],
      observations: [sampleObservation()],
    });

    expect(
      await screen.findByRole('heading', { name: /Alertas del equipo · Agrover/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Canal operativo del equipo/i).length).toBeGreaterThan(0);
    expect(screen.getByText('Agrónomo')).toBeInTheDocument();
    expect(screen.getByText('Responsable operativo')).toBeInTheDocument();
    expect(screen.getAllByText('Contingencia técnica').length).toBeGreaterThan(0);
    expect(screen.getByText('Entrega tardía')).toBeInTheDocument();
    expect(screen.getByText('Batería crítica')).toBeInTheDocument();
  });

  it('muestra el estado desconectado sin inventar avisos pendientes', async () => {
    fetchMissionConversation.mockResolvedValue(emptyConversation());

    renderWhatsApp({
      notices: [],
      link: disconnectedLink(),
    });

    expect(
      await screen.findByText(/Enlace del rover cortado/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/sólo muestra avisos ya recibidos/i),
    ).toBeInTheDocument();
  });

  it('recorrido aviso → consulta → respuesta por canal whatsapp_simulated', async () => {
    const initial = emptyConversation();
    fetchMissionConversation
      .mockResolvedValueOnce(initial)
      .mockResolvedValue({
        ...initial,
        conversation: {
          ...initial.conversation,
          messages: [
            {
              messageId: 'msg-user-1',
              conversationId: 'conv-wa-1',
              role: 'user',
              content: 'Que avisos hay?',
              status: 'complete',
              provenance: null,
              model: null,
              usage: null,
              error: null,
              createdAt: '2026-11-15T10:10:00.000Z',
              updatedAt: '2026-11-15T10:10:00.000Z',
            },
            {
              messageId: 'msg-assistant-1',
              conversationId: 'conv-wa-1',
              role: 'assistant',
              content: 'Hay un indicio de daño visible para el agrónomo.',
              status: 'complete',
              provenance: 'ai_interpretation',
              model: 'gpt-6-luna',
              usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15 },
              error: null,
              createdAt: '2026-11-15T10:10:01.000Z',
              updatedAt: '2026-11-15T10:10:01.000Z',
            },
          ],
        },
      });
    postConversationMessageStream.mockResolvedValue(
      sseBody([
        { type: 'TEXT_MESSAGE_CONTENT', delta: 'Hay un indicio de daño visible.' },
        {
          type: 'rovertito.status',
          status: 'complete',
          usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15 },
          error: null,
        },
      ]),
    );

    renderWhatsApp({
      notices: [sampleNotice()],
      observations: [sampleObservation()],
    });

    expect(await screen.findByText(/Indicio de daño visible/i)).toBeInTheDocument();

    const input = screen.getByLabelText(/Consultá un parámetro/i);
    fireEvent.change(input, { target: { value: 'Que avisos hay?' } });
    fireEvent.submit(input.closest('form')!);

    await waitFor(() => {
      expect(postConversationMessageStream).toHaveBeenCalledWith(
        'run-ui',
        'Que avisos hay?',
        'whatsapp_simulated',
        expect.any(AbortSignal),
      );
    });

    expect(
      await screen.findByText(/Hay un indicio de daño visible para el agrónomo/i),
    ).toBeInTheDocument();
    expect(fetchMissionConversation).toHaveBeenCalledWith('run-ui', 'whatsapp_simulated');
  });
});

