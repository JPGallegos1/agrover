import type { ConversationMessage } from '@agrover/contracts';
import { useEffect, useRef, useState } from 'react';

import { ApiClientError } from '../lib/api';
import { FIELD_COPY } from '../lib/field-copy';
import { useRoveritoConversation } from '../lib/use-rovertito-conversation';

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

export function RoveritoChat({
  runId,
  compact = false,
}: {
  runId: string;
  compact?: boolean;
}) {
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const {
    conversationQuery,
    messages,
    openaiConfigured,
    streamingText,
    streamError,
    isStreaming,
    awaitingPersistedRecovery,
    showGenerating,
    sendMessage,
  } = useRoveritoConversation(runId, 'dashboard');

  useEffect(() => {
    setDraft('');
  }, [runId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, streamingText, isStreaming, awaitingPersistedRecovery]);

  const lastUserMessage = [...messages].reverse().find((message) => message.role === 'user');
  const canRetry = Boolean(draft.trim()) || Boolean(lastUserMessage?.content?.trim());
  const showRetry =
    Boolean(streamError) ||
    sendMessage.isError ||
    messages.some(
      (message) => message.status === 'failed' || message.status === 'interrupted',
    );

  const inputId = compact ? `rovertito-compact-${runId}` : `rovertito-input-${runId}`;

  return (
    <section
      className={`panel rovertito-panel${compact ? ' is-compact' : ''}`}
      aria-labelledby="rovertito-heading"
    >
      <h2 id="rovertito-heading">{compact ? 'Asistente IA' : 'RoVertito'}</h2>
      {!compact && (
        <p className="meta" style={{ marginTop: 0 }}>
          Asistente de la misión: consultas sobre registros ya recibidos. La respuesta es
          interpretación; no reemplaza mediciones ni el contexto climático regional.
        </p>
      )}

      {!openaiConfigured && (
        <div className="link-callout" role="status">
          <p className="meta" style={{ margin: 0 }}>
            {FIELD_COPY.rovertitoUnavailable}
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
          <p className="meta">
            {compact
              ? 'Preguntá lo que quieras sobre la misión.'
              : 'Todavía no hay mensajes en esta misión.'}
          </p>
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
                  <span className="badge">recuperando…</span>
                </div>
                <p className="chat-content meta" style={{ margin: 0 }}>
                  Actualizando desde el servidor…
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
          Podés reintentar la consulta.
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
        {!compact && (
          <label className="chat-label" htmlFor={inputId}>
            Preguntá por un parámetro, un resumen de hallazgos o el estado de la misión
          </label>
        )}
        {compact ? (
          <input
            id={inputId}
            className="chat-input chat-input-single"
            value={draft}
            disabled={showGenerating || !openaiConfigured}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Preguntá lo que quieras"
            aria-label="Preguntá lo que quieras"
          />
        ) : (
          <textarea
            id={inputId}
            className="chat-input"
            rows={3}
            value={draft}
            disabled={showGenerating || !openaiConfigured}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ej.: ¿Qué avisos hay y qué observaciones los sustentan?"
          />
        )}
        <div className="button-row">
          <button
            type="submit"
            className="button"
            disabled={showGenerating || !openaiConfigured || draft.trim().length === 0}
          >
            {showGenerating ? 'Generando…' : compact ? 'Enviar' : 'Consultar'}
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
      {compact && (
        <p className="chat-disclaimer meta">
          Interpretación asistida; no reemplaza mediciones ni el clima regional.
        </p>
      )}
    </section>
  );
}
