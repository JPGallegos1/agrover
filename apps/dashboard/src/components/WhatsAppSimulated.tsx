import type {
  ConversationMessage,
  GetMissionConversationResponse,
  MissionLinkState,
  MissionNotice,
  MissionObservation,
} from '@agrover/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';

import {
  ApiClientError,
  fetchMissionConversation,
  postConversationMessageStream,
} from '../lib/api';
import {
  indexObservationsById,
  resolveNoticeDelivery,
} from '../lib/notice-delivery';
import { consumeSse, isRoveritoEvent } from '../lib/sse';

const WHATSAPP_CHANNEL = 'whatsapp_simulated' as const;

function recipientLabel(recipient: MissionNotice['recipient']): string {
  return recipient === 'agronomist' ? 'Agrónomo' : 'Responsable operativo';
}

function kindLabel(kind: MissionNotice['kind']): string {
  return kind === 'visible_damage_indication'
    ? 'Hallazgo agronómico'
    : 'Contingencia técnica';
}

type TimelineItem =
  | { kind: 'notice'; notice: MissionNotice; at: number }
  | { kind: 'message'; message: ConversationMessage; at: number }
  | { kind: 'streaming'; text: string; at: number };

export function WhatsAppSimulated({
  runId,
  notices,
  observations,
  link,
}: {
  runId: string;
  notices: MissionNotice[];
  observations: MissionObservation[];
  link: MissionLinkState | null;
}) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [streamError, setStreamError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const linkDisconnected = link?.status === 'disconnected';

  const observationsById = useMemo(
    () => indexObservationsById(observations),
    [observations],
  );

  const delayedNoticeCount = useMemo(() => {
    let count = 0;
    for (const notice of notices) {
      if (resolveNoticeDelivery(notice, observationsById).delayedDelivery) {
        count += 1;
      }
    }
    return count;
  }, [notices, observationsById]);

  const conversationQuery = useQuery({
    queryKey: ['runs', runId, 'conversation', WHATSAPP_CHANNEL],
    queryFn: () => fetchMissionConversation(runId, WHATSAPP_CHANNEL),
    retry: false,
  });

  const messages = conversationQuery.data?.conversation.messages ?? [];
  const conversationId = conversationQuery.data?.conversation.conversationId;
  const openaiConfigured = conversationQuery.data?.openaiConfigured ?? false;
  const model = conversationQuery.data?.model ?? 'gpt-6-luna';

  const timeline = useMemo(() => {
    const items: TimelineItem[] = [
      ...notices.map(
        (notice): TimelineItem => ({
          kind: 'notice',
          notice,
          at: new Date(notice.createdAt).getTime(),
        }),
      ),
      ...messages.map(
        (message): TimelineItem => ({
          kind: 'message',
          message,
          at: new Date(message.createdAt).getTime(),
        }),
      ),
    ];
    items.sort((a, b) => a.at - b.at);
    if (isStreaming && streamingText) {
      items.push({ kind: 'streaming', text: streamingText, at: Date.now() });
    }
    return items;
  }, [notices, messages, isStreaming, streamingText]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [timeline.length, streamingText, isStreaming]);

  const sendMessage = useMutation({
    mutationFn: async (content: string) => {
      setStreamError(null);
      setStreamingText('');
      setIsStreaming(true);

      const optimisticUser: ConversationMessage = {
        messageId: `local-wa-user-${Date.now()}`,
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
        ['runs', runId, 'conversation', WHATSAPP_CHANNEL],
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

      const response = await postConversationMessageStream(
        runId,
        content,
        WHATSAPP_CHANNEL,
      );
      await consumeSse(response, (payload) => {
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
      });
    },
    onSettled: async () => {
      setIsStreaming(false);
      setStreamingText('');
      await queryClient.invalidateQueries({
        queryKey: ['runs', runId, 'conversation', WHATSAPP_CHANNEL],
      });
    },
    onError: (error) => {
      setIsStreaming(false);
      setStreamingText('');
      setStreamError(
        error instanceof ApiClientError
          ? error.message
          : 'No se pudo completar la consulta a RoVertito.',
      );
      void queryClient.invalidateQueries({
        queryKey: ['runs', runId, 'conversation', WHATSAPP_CHANNEL],
      });
    },
  });

  return (
    <section className="panel wa-panel" aria-labelledby="wa-sim-heading">
      <h2 id="wa-sim-heading">WhatsApp simulado</h2>
      <p className="meta" style={{ marginTop: 0 }}>
        Experiencia demostrativa dentro del dashboard. Comparte avisos y consultas sobre la
        misma ejecución; no es un canal de mensajería real.
      </p>

      <div className="wa-disclaimer" role="note">
        <p className="meta" style={{ margin: 0 }}>
          <span className="badge badge-wa-sim">Canal simulado</span> Sin número de WhatsApp,
          sin webhook, sin Kapso ni entrega real de plataforma. Los avisos salen de los
          hallazgos/contingencias recibidos; las consultas usan RoVertito real (
          <code>{model}</code>) con hilo <code>{WHATSAPP_CHANNEL}</code>, distinto del chat
          del dashboard.
        </p>
      </div>

      {linkDisconnected && (
        <div className="link-callout" role="status">
          <p className="meta" style={{ margin: 0 }}>
            Enlace del rover desconectado: este canal sólo muestra avisos ya recibidos por la
            plataforma (igual que el dashboard). Las capturas pendientes no aparecen hasta
            recuperar.
          </p>
        </div>
      )}

      {!linkDisconnected && delayedNoticeCount > 0 && (
        <div className="link-callout" role="status">
          <p className="meta" style={{ margin: 0 }}>
            {delayedNoticeCount === 1
              ? 'Hay 1 aviso con entrega tardía'
              : `Hay ${delayedNoticeCount} avisos con entrega tardía`}{' '}
            (capturado durante el corte y recibido al recuperar). La etiqueta permanece en cada
            burbuja aunque el enlace ya esté conectado.
          </p>
        </div>
      )}

      {!openaiConfigured && (
        <div className="link-callout" role="status">
          <p className="meta" style={{ margin: 0 }}>
            <span className="badge badge-disconnected">IA no configurada</span> Falta{' '}
            <code>OPENAI_API_KEY</code>. Podés ver avisos simulados; las consultas quedan
            deshabilitadas hasta configurar la clave.
          </p>
        </div>
      )}

      {conversationQuery.isPending && <p className="meta">Cargando hilo simulado…</p>}
      {conversationQuery.isError && (
        <p className="error" role="alert">
          {conversationQuery.error instanceof ApiClientError
            ? conversationQuery.error.message
            : 'No se pudo cargar la conversación del canal simulado.'}
        </p>
      )}

      {conversationId && (
        <p className="meta">
          Hilo <code>{conversationId}</code> · canal <code>{WHATSAPP_CHANNEL}</code> ·
          ejecución <code>{runId}</code>
        </p>
      )}

      <div className="wa-frame" aria-live="polite">
        <header className="wa-header">
          <div>
            <strong>Agrover · RoVertito</strong>
            <p className="meta" style={{ margin: 0 }}>
              Demo · no es WhatsApp Business
            </p>
          </div>
          <span className="badge badge-wa-sim">Simulado</span>
        </header>

        <div className="wa-log">
          {timeline.length === 0 && !isStreaming ? (
            <p className="meta wa-empty">
              Todavía no hay avisos recibidos ni consultas en este canal. Al avanzar la
              misión aparecerán el indicio de daño (agrónomo) y la contingencia técnica
              (responsable operativo).
            </p>
          ) : (
            <ul className="wa-messages">
              {timeline.map((item) => {
                if (item.kind === 'notice') {
                  const { notice } = item;
                  const delivery = resolveNoticeDelivery(notice, observationsById);
                  return (
                    <li key={`notice-${notice.noticeId}`} className="wa-bubble wa-bubble-notice">
                      <div className="wa-meta">
                        <span className={`badge badge-recipient-${notice.recipient}`}>
                          Para: {recipientLabel(notice.recipient)}
                        </span>{' '}
                        <span className="badge">{kindLabel(notice.kind)}</span>
                        {notice.kind === 'technical_contingency' && (
                          <>
                            {' '}
                            <span className="badge badge-human-attention">
                              Atención humana
                            </span>
                          </>
                        )}
                        {delivery.delayedDelivery && (
                          <>
                            {' '}
                            <span className="badge badge-delayed">entrega tardía</span>
                          </>
                        )}
                      </div>
                      <p className="wa-content">
                        <strong>{notice.title}</strong>
                        {'\n'}
                        {notice.alertReason}
                        {notice.presentationNote ? `\n${notice.presentationNote}` : ''}
                        {notice.serviceEffect
                          ? `\nEfecto en el servicio: ${notice.serviceEffect.summary}`
                          : ''}
                      </p>
                      <p className="meta" style={{ marginBottom: 0 }}>
                        {notice.roverLabel} · momento simulado{' '}
                        {new Date(delivery.simulatedAt).toLocaleTimeString()}
                        {delivery.capturedAt != null ? (
                          <>
                            {' '}
                            · captura {new Date(delivery.capturedAt).toLocaleTimeString()}
                          </>
                        ) : null}
                        {delivery.receivedAt != null ? (
                          <>
                            {' '}
                            · recepción {new Date(delivery.receivedAt).toLocaleTimeString()}
                          </>
                        ) : null}{' '}
                        · aviso <code>{notice.noticeId}</code>
                        {notice.evidence ? (
                          <>
                            {' '}
                            · evidencia <code>{notice.evidence.provenance}</code>
                          </>
                        ) : null}
                      </p>
                    </li>
                  );
                }

                if (item.kind === 'streaming') {
                  return (
                    <li key="streaming" className="wa-bubble wa-bubble-assistant is-pending">
                      <div className="wa-meta">
                        <strong>RoVertito</strong> <span className="badge">generando…</span>
                      </div>
                      <p className="wa-content">{item.text}</p>
                    </li>
                  );
                }

                const { message } = item;
                const isUser = message.role === 'user';
                return (
                  <li
                    key={message.messageId}
                    className={`wa-bubble ${isUser ? 'wa-bubble-user' : 'wa-bubble-assistant'}${
                      message.status !== 'complete' ? ' is-pending' : ''
                    }`}
                  >
                    <div className="wa-meta">
                      <strong>{isUser ? 'Vos' : 'RoVertito'}</strong>
                      {!isUser && (
                        <>
                          {' '}
                          <span className="badge badge-ai">ai_interpretation</span>
                        </>
                      )}
                    </div>
                    <p className="wa-content">{message.content || '…'}</p>
                    {message.error && (
                      <p className="error" style={{ marginBottom: 0 }}>
                        {message.error.message}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <div ref={bottomRef} />
        </div>

        {(streamError || sendMessage.isError) && (
          <p className="error" role="alert" style={{ margin: '0.6rem 0.75rem 0' }}>
            {streamError ??
              (sendMessage.error instanceof ApiClientError
                ? sendMessage.error.message
                : 'Error al consultar.')}{' '}
            Podés reintentar; no se promete recuperar cada chunk interrumpido.
          </p>
        )}

        <form
          className="wa-form"
          onSubmit={(event) => {
            event.preventDefault();
            const content = draft.trim();
            if (!content || isStreaming || !openaiConfigured) {
              return;
            }
            setDraft('');
            sendMessage.mutate(content);
          }}
        >
          <label className="chat-label" htmlFor={`wa-input-${runId}`}>
            Consultá un parámetro o lo ocurrido en la misión (misma fuente que el dashboard)
          </label>
          <textarea
            id={`wa-input-${runId}`}
            className="chat-input"
            rows={2}
            value={draft}
            disabled={isStreaming || !openaiConfigured}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ej.: ¿Qué avisos hay para el agrónomo y qué los sustenta?"
          />
          <div className="button-row">
            <button
              type="submit"
              className="button"
              disabled={isStreaming || !openaiConfigured || draft.trim().length === 0}
            >
              {isStreaming ? 'Generando…' : 'Enviar consulta'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
