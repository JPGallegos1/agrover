import type {
  ConversationMessage,
  GetMissionConversationResponse,
  RoveritoSseEvent,
} from '@agrover/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import {
  ApiClientError,
  fetchMissionConversation,
  postConversationMessageStream,
} from '../lib/api';

function isRoveritoEvent(value: unknown): value is RoveritoSseEvent {
  return (
    typeof value === 'object' &&
    value !== null &&
    'type' in value &&
    (((value as { type: string }).type === 'rovertito.meta') ||
      (value as { type: string }).type === 'rovertito.status')
  );
}

function statusLabel(status: ConversationMessage['status']): string {
  switch (status) {
    case 'streaming':
      return 'generando…';
    case 'failed':
      return 'falló';
    case 'interrupted':
      return 'interrumpida';
    default:
      return 'completa';
  }
}

async function consumeSse(
  response: Response,
  onEvent: (payload: unknown) => void,
  signal?: AbortSignal,
): Promise<void> {
  if (!response.body) {
    throw new Error('La respuesta SSE no incluye cuerpo');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const abort = () => {
    void reader.cancel().catch(() => undefined);
  };
  if (signal) {
    if (signal.aborted) {
      abort();
      return;
    }
    signal.addEventListener('abort', abort, { once: true });
  }

  try {
    while (true) {
      if (signal?.aborted) {
        break;
      }
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop() ?? '';
      for (const part of parts) {
        if (signal?.aborted) {
          return;
        }
        const dataLines = part
          .split('\n')
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trimStart());
        if (dataLines.length === 0) {
          continue;
        }
        const raw = dataLines.join('\n');
        if (!raw || raw === '[DONE]') {
          continue;
        }
        try {
          onEvent(JSON.parse(raw) as unknown);
        } catch {
          // Ignorar marcos no JSON.
        }
      }
    }
  } finally {
    if (signal) {
      signal.removeEventListener('abort', abort);
    }
  }
}

export function RoveritoChat({ runId }: { runId: string }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [streamError, setStreamError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const activeRunIdRef = useRef(runId);

  useEffect(() => {
    activeRunIdRef.current = runId;
    abortRef.current?.abort();
    abortRef.current = null;
    setDraft('');
    setStreamingText('');
    setStreamError(null);
    setIsStreaming(false);
  }, [runId]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const conversationQuery = useQuery({
    queryKey: ['runs', runId, 'conversation'],
    queryFn: () => fetchMissionConversation(runId),
    retry: false,
    // Tras recargar, un asistente puede seguir `streaming` en D1 hasta que
    // waitUntil cierre o la reconciliación (>20s) lo marque interrupted.
    // Refetch periódico recupera complete/failed/interrupted y habilita Reintentar.
    refetchInterval: (query) => {
      const messages = query.state.data?.conversation.messages ?? [];
      return messages.some((message) => message.status === 'streaming') ? 2_000 : false;
    },
    refetchIntervalInBackground: true,
  });

  const messages = conversationQuery.data?.conversation.messages ?? [];
  const hasPersistedStreaming = messages.some((message) => message.status === 'streaming');
  const awaitingPersistedRecovery = hasPersistedStreaming && !isStreaming;

  // Al recargar: si el GET trae streaming y luego reconcilia a failed/interrupted,
  // o si waitUntil ya dejó complete, reflejar el estado terminal en la UI.
  useEffect(() => {
    if (isStreaming) {
      return;
    }
    const lastAssistant = [...messages].reverse().find((message) => message.role === 'assistant');
    if (!lastAssistant) {
      return;
    }
    if (lastAssistant.status === 'failed' || lastAssistant.status === 'interrupted') {
      setStreamError(
        lastAssistant.error?.message ??
          'La generación no se completó. Podés reintentar la consulta.',
      );
      return;
    }
    if (lastAssistant.status === 'complete') {
      setStreamError(null);
    }
  }, [messages, isStreaming]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, streamingText, isStreaming, awaitingPersistedRecovery]);

  const sendMessage = useMutation({
    mutationFn: async (content: string) => {
      const boundRunId = runId;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setStreamError(null);
      setStreamingText('');
      setIsStreaming(true);

      const optimisticUser: ConversationMessage = {
        messageId: `local-user-${Date.now()}`,
        conversationId: conversationQuery.data?.conversation.conversationId ?? 'pending',
        role: 'user',
        content,
        status: 'complete',
        provenance: null,
        model: null,
        usage: null,
        error: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      queryClient.setQueryData<GetMissionConversationResponse>(
        ['runs', boundRunId, 'conversation'],
        (previous) => {
          if (!previous) {
            return previous;
          }
          return {
            ...previous,
            conversation: {
              ...previous.conversation,
              messages: [...previous.conversation.messages, optimisticUser],
            },
          };
        },
      );

      const isStale = () =>
        controller.signal.aborted || activeRunIdRef.current !== boundRunId;

      try {
        const response = await postConversationMessageStream(
          boundRunId,
          content,
          controller.signal,
        );
        await consumeSse(
          response,
          (payload) => {
            if (isStale()) {
              return;
            }
            if (isRoveritoEvent(payload)) {
              if (payload.type === 'rovertito.status' && payload.status === 'failed') {
                setStreamError(payload.error?.message ?? 'La generación falló');
              }
              return;
            }
            if (
              typeof payload === 'object' &&
              payload !== null &&
              (payload as { type?: string }).type === 'TEXT_MESSAGE_CONTENT' &&
              typeof (payload as { delta?: unknown }).delta === 'string'
            ) {
              setStreamingText((current) => current + (payload as { delta: string }).delta);
            }
            if (
              typeof payload === 'object' &&
              payload !== null &&
              (payload as { type?: string }).type === 'RUN_ERROR'
            ) {
              const message =
                typeof (payload as { message?: unknown }).message === 'string'
                  ? (payload as { message: string }).message
                  : 'Error del proveedor de IA';
              setStreamError(message);
            }
          },
          controller.signal,
        );
      } catch (error) {
        if (controller.signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
          return;
        }
        throw error;
      }
    },
    onSettled: async () => {
      if (activeRunIdRef.current !== runId) {
        return;
      }
      setIsStreaming(false);
      setStreamingText('');
      await queryClient.invalidateQueries({ queryKey: ['runs', runId, 'conversation'] });
    },
    onError: (error) => {
      if (activeRunIdRef.current !== runId) {
        return;
      }
      setIsStreaming(false);
      setStreamingText('');
      setStreamError(
        error instanceof ApiClientError
          ? error.message
          : 'No se pudo completar la consulta a RoVertito.',
      );
      void queryClient.invalidateQueries({ queryKey: ['runs', runId, 'conversation'] });
    },
  });

  const openaiConfigured = conversationQuery.data?.openaiConfigured ?? false;
  const model = conversationQuery.data?.model ?? 'gpt-6-luna';
  const lastUserMessage = [...messages].reverse().find((message) => message.role === 'user');
  const canRetry =
    Boolean(draft.trim()) || Boolean(lastUserMessage?.content?.trim());
  const showRetry =
    Boolean(streamError) ||
    sendMessage.isError ||
    messages.some(
      (message) => message.status === 'failed' || message.status === 'interrupted',
    );
  const showGenerating = isStreaming || awaitingPersistedRecovery;

  return (
    <section className="panel" aria-labelledby="rovertito-heading">
      <h2 id="rovertito-heading">RoVertito</h2>
      <p className="meta" style={{ marginTop: 0 }}>
        Consultas reales sobre los registros de esta ejecución (herramientas de servidor +{' '}
        <code>{model}</code>). La respuesta es interpretación; no reemplaza mediciones ni POWER.
      </p>

      {!openaiConfigured && (
        <div className="link-callout" role="status">
          <p className="meta" style={{ margin: 0 }}>
            <span className="badge badge-disconnected">IA no configurada</span> Falta{' '}
            <code>OPENAI_API_KEY</code> en el Worker. Configurala en{' '}
            <code>apps/api/.dev.vars</code> para desarrollo local. La misión y el dashboard siguen
            disponibles.
          </p>
        </div>
      )}

      {conversationQuery.isPending && <p className="meta">Cargando conversación…</p>}
      {conversationQuery.isError && (
        <p className="error" role="alert">
          {conversationQuery.error instanceof ApiClientError
            ? conversationQuery.error.message
            : 'No se pudo cargar la conversación.'}
        </p>
      )}

      <div className="chat-log" aria-live="polite">
        {messages.length === 0 && !showGenerating ? (
          <p className="meta">Todavía no hay mensajes en esta ejecución.</p>
        ) : (
          <ul className="chat-messages">
            {messages.map((message) => (
              <li
                key={message.messageId}
                className={`chat-bubble chat-bubble-${message.role}${message.status !== 'complete' ? ' is-pending' : ''}`}
              >
                <div className="chat-meta">
                  <strong>{message.role === 'user' ? 'Vos' : 'RoVertito'}</strong>
                  {message.role === 'assistant' && (
                    <>
                      {' '}
                      <span className="badge badge-ai">ai_interpretation</span>{' '}
                      <span className="badge">{statusLabel(message.status)}</span>
                    </>
                  )}
                </div>
                <p className="chat-content">{message.content || '…'}</p>
                {message.error && (
                  <p className="error" style={{ marginBottom: 0 }}>
                    {message.error.message}
                  </p>
                )}
                {message.usage && (
                  <p className="meta" style={{ marginBottom: 0 }}>
                    Tokens: entrada {message.usage.inputTokens ?? '—'} · salida{' '}
                    {message.usage.outputTokens ?? '—'} · total{' '}
                    {message.usage.totalTokens ?? '—'}
                  </p>
                )}
              </li>
            ))}
            {isStreaming && streamingText && (
              <li className="chat-bubble chat-bubble-assistant is-pending">
                <div className="chat-meta">
                  <strong>RoVertito</strong> <span className="badge">generando…</span>
                </div>
                <p className="chat-content">{streamingText}</p>
              </li>
            )}
            {awaitingPersistedRecovery && !streamingText && (
              <li className="chat-bubble chat-bubble-assistant is-pending">
                <div className="chat-meta">
                  <strong>RoVertito</strong>{' '}
                  <span className="badge">recuperando estado…</span>
                </div>
                <p className="chat-content meta" style={{ margin: 0 }}>
                  Hay una generación en curso o pendiente de cierre. Actualizando desde el
                  servidor…
                </p>
              </li>
            )}
          </ul>
        )}
        <div ref={bottomRef} />
      </div>

      {(streamError || sendMessage.isError) && (
        <p className="error" role="alert">
          {streamError ??
            (sendMessage.error instanceof ApiClientError
              ? sendMessage.error.message
              : 'Error al consultar.')}{' '}
          Podés reintentar la consulta; no se promete recuperar cada chunk interrumpido.
        </p>
      )}

      <form
        className="chat-form"
        onSubmit={(event) => {
          event.preventDefault();
          const content = draft.trim();
          if (!content || showGenerating || !openaiConfigured) {
            return;
          }
          setDraft('');
          sendMessage.mutate(content);
        }}
      >
        <label className="chat-label" htmlFor={`rovertito-input-${runId}`}>
          Preguntá por un parámetro, un resumen de hallazgos o el estado de la ejecución
        </label>
        <textarea
          id={`rovertito-input-${runId}`}
          className="chat-input"
          rows={3}
          value={draft}
          disabled={showGenerating || !openaiConfigured}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Ej.: ¿Qué avisos hay y qué observaciones los sustentan?"
        />
        <div className="button-row">
          <button
            type="submit"
            className="button"
            disabled={showGenerating || !openaiConfigured || draft.trim().length === 0}
          >
            {showGenerating ? 'Generando…' : 'Consultar'}
          </button>
          {showRetry && (
            <button
              type="button"
              className="button button-secondary"
              disabled={showGenerating || !openaiConfigured || !canRetry}
              onClick={() => {
                const content = draft.trim() || lastUserMessage?.content?.trim();
                if (!content) {
                  return;
                }
                setDraft(content);
                sendMessage.mutate(content);
              }}
            >
              Reintentar
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
