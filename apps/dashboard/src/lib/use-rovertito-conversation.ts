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

type SessionIdentity = {
  runId: string;
  channel: ConversationChannel;
};

function sameIdentity(a: SessionIdentity, b: SessionIdentity): boolean {
  return a.runId === b.runId && a.channel === b.channel;
}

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
  const abortRef = useRef<AbortController | null>(null);
  const activeIdentityRef = useRef<SessionIdentity>({ runId, channel });

  useEffect(() => {
    activeIdentityRef.current = { runId, channel };
    abortRef.current?.abort();
    abortRef.current = null;
    setStreamingText('');
    setStreamError(null);
    setIsStreaming(false);
  }, [runId, channel]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const conversationQuery = useQuery({
    queryKey,
    queryFn: () => fetchMissionConversation(runId, channel),
    retry: false,
  });

  const conversationId = conversationQuery.data?.conversation.conversationId;
  const messages = conversationQuery.data?.conversation.messages ?? [];
  const openaiConfigured = conversationQuery.data?.openaiConfigured ?? false;
  const model = conversationQuery.data?.model ?? 'gpt-6-luna';

  const sendMessage = useMutation({
    mutationFn: async (content: string) => {
      const bound: SessionIdentity = { runId, channel };
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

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

      const isStale = () =>
        controller.signal.aborted || !sameIdentity(activeIdentityRef.current, bound);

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
      if (!sameIdentity(activeIdentityRef.current, { runId, channel })) {
        return;
      }
      setIsStreaming(false);
      setStreamingText('');
      await queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => {
      if (!sameIdentity(activeIdentityRef.current, { runId, channel })) {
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
    sendMessage,
  };
}
