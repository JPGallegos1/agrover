import type {
  ConversationMessage,
  MissionLinkState,
  MissionNotice,
  MissionObservation,
} from '@agrover/contracts';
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
      className="panel wa-panel"
      aria-labelledby="wa-sim-heading"
    >
      <h2 id="wa-sim-heading">{FIELD_COPY.teamAlertsTitle}</h2>
      <p className="meta" style={{ marginTop: 0 }}>
        {FIELD_COPY.teamAlertsSubtitle}. Avisos de hallazgos y consultas al asistente de la
        misión.
      </p>

      {linkDisconnected && (
        <div className="link-callout" role="status">
          <p className="meta" style={{ margin: 0 }}>
            Enlace del rover cortado: este panel sólo muestra avisos ya recibidos. Las capturas
            pendientes no aparecen hasta recuperar.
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

      <div className="wa-frame" aria-live="polite">
        <header className="wa-header">
          <div>
            <strong>Agrover · Alertas del equipo</strong>
            <p className="meta" style={{ margin: 0 }}>
              {conversationId
                ? conversationDisplayCode(conversationId)
                : FIELD_COPY.teamAlertsSubtitle}
            </p>
          </div>
        </header>

        <div className="wa-log">
          {timeline.length === 0 && !showGenerating ? (
            <p className="meta wa-empty">{FIELD_COPY.teamAlertsEmpty}</p>
          ) : (
            <ul className="wa-messages">
              {awaitingPersistedRecovery && !streamingText && (
                <li className="wa-bubble wa-bubble-assistant is-pending">
                  <div className="wa-meta">
                    <strong>RoVertito</strong>{' '}
                    <span className="badge">recuperando…</span>
                  </div>
                  <p className="wa-content meta" style={{ margin: 0 }}>
                    Actualizando desde el servidor…
                  </p>
                </li>
              )}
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
                        <span className="badge">{kindLabel(notice.kind)}</span>{' '}
                        <span className="badge">
                          {noticeDisplayCode(notice.noticeId, notice.recipient)}
                        </span>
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
                        {notice.roverLabel} ·{' '}
                        {new Date(delivery.simulatedAt).toLocaleTimeString()}
                        {delivery.receivedAt != null ? (
                          <>
                            {' '}
                            · recepción {new Date(delivery.receivedAt).toLocaleTimeString()}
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
            Podés reintentar.
          </p>
        )}

        <form
          className="wa-form"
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
          <label className="chat-label" htmlFor={`wa-input-${runId}`}>
            Consultá un parámetro o lo ocurrido en la misión
          </label>
          <textarea
            id={`wa-input-${runId}`}
            className="chat-input"
            rows={2}
            value={draft}
            disabled={showGenerating || !openaiConfigured}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ej.: ¿Qué avisos hay para el agrónomo y qué los sustenta?"
          />
          <div className="button-row">
            <button
              type="submit"
              className="button"
              disabled={showGenerating || !openaiConfigured || draft.trim().length === 0}
            >
              {showGenerating ? 'Generando…' : 'Enviar consulta'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
