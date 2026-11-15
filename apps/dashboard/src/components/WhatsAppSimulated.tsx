import type {
  ConversationMessage,
  MissionLinkState,
  MissionNotice,
  MissionObservation,
} from '@agrover/contracts';
import { AlertTriangle, Bot, MessageSquare, Send, UserRound } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { ApiClientError } from '../lib/api';
import { conversationDisplayCode, noticeDisplayCode } from '../lib/display-codes';
import { FIELD_COPY } from '../lib/field-copy';
import {
  indexObservationsById,
  resolveNoticeDelivery,
} from '../lib/notice-delivery';
import { useRoveritoConversation } from '../lib/use-rovertito-conversation';
import { TechnicalIds } from './TechnicalIds';

const TEAM_ALERTS_CHANNEL = 'whatsapp_simulated' as const;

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
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const linkDisconnected = link?.status === 'disconnected';
  const {
    conversationQuery,
    conversationId,
    messages,
    openaiConfigured,
    streamingText,
    streamError,
    isStreaming,
    awaitingPersistedRecovery,
    showGenerating,
    sendMessage,
  } = useRoveritoConversation(runId, TEAM_ALERTS_CHANNEL);

  useEffect(() => {
    setDraft('');
  }, [runId]);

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
  }, [timeline.length, streamingText, isStreaming, awaitingPersistedRecovery]);

  return (
    <section
      id="alertas-equipo"
      className="view-panel alertas-panel"
      aria-labelledby="wa-sim-heading"
    >
      <div className="panel team-card">
        <div className="team-card-head">
          <span className="team-card-icon">
            <AlertTriangle aria-hidden />
          </span>
          <div>
            <h2 id="wa-sim-heading">{FIELD_COPY.teamAlertsTitle}</h2>
            <p className="meta" style={{ margin: 0 }}>
              {FIELD_COPY.teamAlertsSubtitle}. Avisos de hallazgos y consultas al asistente.
            </p>
          </div>
        </div>

        {linkDisconnected && (
          <div className="link-callout" role="status">
            <p className="meta" style={{ margin: 0 }}>
              Enlace del rover cortado: este panel sólo muestra avisos ya recibidos.
            </p>
          </div>
        )}

        {!linkDisconnected && delayedNoticeCount > 0 && (
          <div className="link-callout" role="status">
            <p className="meta" style={{ margin: 0 }}>
              {delayedNoticeCount === 1
                ? 'Hay 1 aviso con entrega tardía'
                : `Hay ${delayedNoticeCount} avisos con entrega tardía`}{' '}
              (capturado durante el corte y recibido al recuperar).
            </p>
          </div>
        )}

        {!openaiConfigured && (
          <div className="link-callout" role="status">
            <p className="meta" style={{ margin: 0 }}>
              {FIELD_COPY.rovertitoUnavailable}
            </p>
          </div>
        )}

        {conversationQuery.isPending && <p className="meta">Cargando alertas…</p>}
        {conversationQuery.isError && (
          <p className="error" role="alert">
            {conversationQuery.error instanceof ApiClientError
              ? conversationQuery.error.message
              : 'No se pudo cargar el canal de alertas.'}
          </p>
        )}

        {conversationId && (
          <TechnicalIds
            entries={[
              { label: 'conversationId', value: conversationId },
              { label: 'channel', value: TEAM_ALERTS_CHANNEL },
              { label: 'runId', value: runId },
            ]}
          />
        )}

        {notices.length === 0 && messages.length === 0 && !showGenerating ? (
          <p className="meta">{FIELD_COPY.teamAlertsEmpty}</p>
        ) : (
          <div className="team-table-wrap">
            <table className="team-table">
              <thead>
                <tr>
                  <th scope="col">Miembro / origen</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Detalle</th>
                  <th scope="col">Área</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Hora</th>
                </tr>
              </thead>
              <tbody>
                {notices.map((notice) => {
                  const delivery = resolveNoticeDelivery(notice, observationsById);
                  const tone =
                    notice.kind === 'technical_contingency'
                      ? 'danger'
                      : delivery.delayedDelivery
                        ? 'warn'
                        : 'ok';
                  return (
                    <tr key={`notice-${notice.noticeId}`}>
                      <td>
                        <div className="team-person">
                          <span className="team-avatar" aria-hidden>
                            <UserRound />
                          </span>
                          <div>
                            <strong>{recipientLabel(notice.recipient)}</strong>
                            <p className="meta" style={{ margin: 0 }}>
                              {noticeDisplayCode(notice.noticeId, notice.recipient)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="team-chip">{kindLabel(notice.kind)}</span>
                      </td>
                      <td>
                        <strong>{notice.title}</strong>
                        <p className="meta" style={{ margin: '0.15rem 0 0' }}>
                          {notice.alertReason}
                        </p>
                      </td>
                      <td>
                        <span className="team-chip">{notice.roverLabel}</span>
                      </td>
                      <td>
                        <span className={`team-status team-status-${tone}`}>
                          <span className="team-status-dot" aria-hidden />
                          {delivery.delayedDelivery ? 'Entrega tardía' : 'Recibido'}
                        </span>
                      </td>
                      <td className="tabular-nums">
                        {new Date(delivery.simulatedAt).toLocaleTimeString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="panel team-card">
        <div className="team-card-head">
          <span className="team-card-icon">
            <MessageSquare aria-hidden />
          </span>
          <div>
            <h3 style={{ margin: 0 }}>Consultas del canal</h3>
            <p className="meta" style={{ margin: 0 }}>
              {conversationId
                ? conversationDisplayCode(conversationId)
                : 'Mensajes del equipo con RoVertito'}
            </p>
          </div>
        </div>

        <div className="chat-log" aria-live="polite">
          {timeline.filter((item) => item.kind !== 'notice').length === 0 &&
          !showGenerating ? (
            <p className="meta">Todavía no hay consultas en el canal.</p>
          ) : (
            <ul className="chat-messages">
              {awaitingPersistedRecovery && !streamingText && (
                <li className="chat-bubble chat-bubble-assistant is-pending">
                  <div className="chat-meta">
                    <strong>RoVertito</strong> <span className="badge">recuperando…</span>
                  </div>
                  <p className="chat-content meta" style={{ margin: 0 }}>
                    Actualizando desde el servidor…
                  </p>
                </li>
              )}
              {timeline.map((item) => {
                if (item.kind === 'notice') return null;
                if (item.kind === 'streaming') {
                  return (
                    <li key="streaming" className="chat-bubble chat-bubble-assistant is-pending">
                      <div className="chat-meta">
                        <strong>RoVertito</strong> <span className="badge">generando…</span>
                      </div>
                      <p className="chat-content">{item.text}</p>
                    </li>
                  );
                }
                const { message } = item;
                const isUser = message.role === 'user';
                return (
                  <li
                    key={message.messageId}
                    className={`chat-bubble ${isUser ? 'chat-bubble-user' : 'chat-bubble-assistant'}${
                      message.status !== 'complete' ? ' is-pending' : ''
                    }`}
                  >
                    <div className="chat-meta">
                      <strong>{isUser ? 'Vos' : 'RoVertito'}</strong>
                    </div>
                    <p className="chat-content">{message.content || '…'}</p>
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
          <p className="error" role="alert">
            {streamError ??
              (sendMessage.error instanceof ApiClientError
                ? sendMessage.error.message
                : 'Error al consultar.')}{' '}
            Podés reintentar.
          </p>
        )}

        <form
          className="rovertito-composer"
          onSubmit={(event) => {
            event.preventDefault();
            const content = draft.trim();
            if (!content || showGenerating || !openaiConfigured) return;
            setDraft('');
            sendMessage.mutate(content);
          }}
        >
          <div className="rovertito-composer-box">
            <span className="rovertito-attach" aria-hidden>
              <Bot />
            </span>
            <input
              id={`wa-input-${runId}`}
              className="rovertito-composer-input"
              value={draft}
              disabled={showGenerating || !openaiConfigured}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Consultá un parámetro o lo ocurrido en la misión"
              aria-label="Consultá un parámetro o lo ocurrido en la misión"
            />
            <button
              type="submit"
              className="rovertito-send"
              disabled={showGenerating || !openaiConfigured || draft.trim().length === 0}
              aria-label={showGenerating ? 'Generando' : 'Enviar consulta'}
            >
              <Send aria-hidden />
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
