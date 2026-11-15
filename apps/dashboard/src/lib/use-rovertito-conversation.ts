import type {
  ConversationChannel,
  ConversationMessage,
  GetMissionConversationResponse,
} from '@agrover/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import {
  ApiClientError,
  fetchMissionConversation,
  postConversationMessageStream,
} from './api';
import { consumeSse, isRoveritoEvent } from './sse';
import { createStreamSession, type StreamSessionIdentity } from './stream-session';

/**
 * Ciclo compartido de consulta RoVertito por canal (dashboard / WhatsApp simulado):
 * carga, optimismo, SSE, errores e invalidación de caché.
 * Cancela streams y rechaza callbacks obsoletos al cambiar runId/channel.
 */
export function useRoveritoConversation(runId: string, channel: ConversationChannel) {
  const queryClient = useQueryClient();
  const queryKey = ['runs', runId, 'conversation', channel] as const;
  const [streamingText, setStreamingText] = useState('');
  const [streamError, setStreamError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const sessionRef = useRef(createStreamSession({ runId, channel }));

  useEffect(() => {
    sessionRef.current.setIdentity({ runId, channel });
    setStreamingText('');
    setStreamError(null);
    setIsStreaming(false);
  }, [runId, channel]);

  useEffect(() => {
    const session = sessionRef.current;
    return () => {
      session.abort();
    };
  }, []);

  const conversationQuery = useQuery({
    queryKey,
    queryFn: () => fetchMissionConversation(runId, channel),
    retry: false,
    // Tras recargar, un asistente puede seguir `streaming` en D1 hasta que
    // waitUntil cierre o la reconciliación (>20s) lo marque interrupted.
    // Refetch periódico recupera complete/failed/interrupted y habilita Reintentar.
    refetchInterval: (query) => {
      const rows = query.state.data?.conversation.messages ?? [];
      return rows.some((message) => message.status === 'streaming') ? 2_000 : false;
    },
    refetchIntervalInBackground: true,
  });

  const conversationId = conversationQuery.data?.conversation.conversationId;
  const messages = conversationQuery.data?.conversation.messages ?? [];
  const openaiConfigured = conversationQuery.data?.openaiConfigured ?? false;
  const model = conversationQuery.data?.model ?? 'gpt-6-luna';
  const hasPersistedStreaming = messages.some((message) => message.status === 'streaming');
  const awaitingPersistedRecovery = hasPersistedStreaming && !isStreaming;
  const showGenerating = isStreaming || awaitingPersistedRecovery;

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

  const sendMessage = useMutation({
    mutationFn: async (content: string) => {
      const bound: StreamSessionIdentity = { runId, channel };
      const controller = sessionRef.current.begin(bound);
      if (!controller) {
        return;
      }

      setStreamError(null);
      setStreamingText('');
      setIsStreaming(true);

      const optimisticUser: ConversationMessage = {
        messageId: `local-${channel}-${Date.now()}`,
        conversationId: conversationId ?? 'pending',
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
        ['runs', bound.runId, 'conversation', bound.channel],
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

      try {
        const response = await postConversationMessageStream(
          bound.runId,
          content,
          bound.channel,
          controller.signal,
        );
        await consumeSse(
          response,
          (payload) => {
            if (sessionRef.current.isStale(bound, controller.signal)) {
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
        if (
          controller.signal.aborted ||
          (error instanceof DOMException && error.name === 'AbortError')
        ) {
          return;
        }
        throw error;
      }
    },
    onSettled: async () => {
      if (sessionRef.current.isStale({ runId, channel })) {
        return;
      }
      setIsStreaming(false);
      setStreamingText('');
      await queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => {
      if (sessionRef.current.isStale({ runId, channel })) {
        return;
      }
      setIsStreaming(false);
      setStreamingText('');
      setStreamError(
        error instanceof ApiClientError
          ? error.message
          : 'No se pudo completar la consulta a RoVertito.',
      );
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  return {
    conversationQuery,
    conversationId,
    messages,
    openaiConfigured,
    model,
    streamingText,
    streamError,
    isStreaming,
    awaitingPersistedRecovery,
    showGenerating,
    sendMessage,
  };
}
