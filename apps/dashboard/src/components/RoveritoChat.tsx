import type { ConversationMessage } from '@agrover/contracts';
import { useEffect, useRef, useState } from 'react';

import { ApiClientError } from '../lib/api';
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

export function RoveritoChat({ runId }: { runId: string }) {
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const {
    conversationQuery,
    messages,
    openaiConfigured,
    model,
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
