import type { ConversationMessage } from '@agrover/contracts';
import { Bot, Paperclip, Plus, Send, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { ApiClientError } from '../lib/api';
import { FIELD_COPY } from '../lib/field-copy';
import { useRoveritoConversation } from '../lib/use-rovertito-conversation';

const SUGGESTIONS = [
  'Resumen de la misión',
  '¿Qué hallazgos hay?',
  'Estado de la flota',
  'Contexto climático',
] as const;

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

function previewFromMessages(messages: ConversationMessage[]): string {
  const lastUser = [...messages].reverse().find((message) => message.role === 'user');
  if (lastUser?.content?.trim()) {
    return lastUser.content.trim().slice(0, 72);
  }
  return 'Conversación de la misión';
}

export function RoveritoChat({
  runId,
  compact = false,
}: {
  runId: string;
  compact?: boolean;
}) {
  const [draft, setDraft] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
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
    setComposerOpen(false);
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

  const hasThread = messages.length > 0 || showGenerating;
  const showEmptyHero = !compact && !hasThread && !composerOpen;

  const historyItems = useMemo(() => {
    if (messages.length === 0) return [];
    return [
      {
        id: 'current',
        title: previewFromMessages(messages),
        active: true,
      },
    ];
  }, [messages]);

  const submit = (content: string) => {
    const trimmed = content.trim();
    if (!trimmed || showGenerating || !openaiConfigured) {
      return;
    }
    setDraft('');
    setComposerOpen(true);
    sendMessage.mutate(trimmed);
  };

  const inputId = compact ? `rovertito-compact-${runId}` : `rovertito-input-${runId}`;

  if (compact) {
    return (
      <section
        className="panel rovertito-panel is-compact"
        aria-labelledby="rovertito-heading"
      >
        <div className="rovertito-compact-head">
          <span className="rovertito-orb is-sm" aria-hidden>
            <Bot />
          </span>
          <div>
            <h2 id="rovertito-heading">Asistente IA</h2>
            <p className="meta" style={{ margin: 0 }}>
              Consultas sobre la misión
            </p>
          </div>
        </div>

        {!openaiConfigured && (
          <div className="link-callout" role="status">
            <p className="meta" style={{ margin: 0 }}>
              {FIELD_COPY.rovertitoUnavailable}
            </p>
          </div>
        )}

        <div className="chat-log" aria-live="polite">
          {messages.length === 0 && !showGenerating ? (
            <p className="meta">Preguntá lo que quieras sobre la misión.</p>
          ) : (
            <MessageList
              messages={messages}
              streamingText={streamingText}
              isStreaming={isStreaming}
              awaitingPersistedRecovery={awaitingPersistedRecovery}
            />
          )}
          <div ref={bottomRef} />
        </div>

        <form
          className="chat-form"
          onSubmit={(event) => {
            event.preventDefault();
            submit(draft);
          }}
        >
          <input
            id={inputId}
            className="chat-input chat-input-single"
            value={draft}
            disabled={showGenerating || !openaiConfigured}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Preguntá lo que quieras"
            aria-label="Preguntá lo que quieras"
          />
          <div className="rovertito-chip-row">
            {SUGGESTIONS.slice(0, 2).map((item) => (
              <button
                key={item}
                type="button"
                className="rovertito-chip"
                disabled={showGenerating || !openaiConfigured}
                onClick={() => submit(item)}
              >
                {item}
              </button>
            ))}
          </div>
          <button
            type="submit"
            className="button"
            disabled={showGenerating || !openaiConfigured || draft.trim().length === 0}
          >
            {showGenerating ? 'Generando…' : 'Enviar'}
          </button>
        </form>
        <p className="chat-disclaimer meta">
          Interpretación asistida; no reemplaza mediciones ni el clima regional.
        </p>
      </section>
    );
  }

  return (
    <section className="rovertito-studio" aria-labelledby="rovertito-heading">
      <aside className="rovertito-sidebar panel" aria-label="Historial">
        <button
          type="button"
          className="button rovertito-new"
          onClick={() => {
            setComposerOpen(false);
            setDraft('');
          }}
        >
          <Plus aria-hidden className="rovertito-new-icon" />
          Nueva
        </button>

        <p className="rovertito-side-label">Sugerencias</p>
        <ul className="rovertito-side-list">
          {SUGGESTIONS.map((item) => (
            <li key={item}>
              <button
                type="button"
                className="rovertito-side-item"
                disabled={showGenerating || !openaiConfigured}
                onClick={() => submit(item)}
              >
                <Sparkles aria-hidden />
                <span>{item}</span>
              </button>
            </li>
          ))}
        </ul>

        <p className="rovertito-side-label">Historial</p>
        {historyItems.length === 0 ? (
          <p className="meta">Todavía no hay consultas en esta misión.</p>
        ) : (
          <ul className="rovertito-side-list">
            {historyItems.map((item) => (
              <li key={item.id}>
                <button type="button" className="rovertito-side-item is-active">
                  <Bot aria-hidden />
                  <span>{item.title}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      <div className="rovertito-stage panel">
        <h2 id="rovertito-heading" className="visually-hidden">
          RoVertito
        </h2>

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

        {showEmptyHero ? (
          <div className="rovertito-hero">
            <span className="rovertito-orb" aria-hidden>
              <Bot />
            </span>
            <p className="rovertito-hero-title">Hola, ¿qué querés saber del lote?</p>
            <p className="meta">
              Consultas sobre registros ya recibidos. La respuesta es interpretación; no
              reemplaza mediciones ni el clima regional.
            </p>
          </div>
        ) : (
          <div className="chat-log rovertito-thread" aria-live="polite">
            <MessageList
              messages={messages}
              streamingText={streamingText}
              isStreaming={isStreaming}
              awaitingPersistedRecovery={awaitingPersistedRecovery}
            />
            <div ref={bottomRef} />
          </div>
        )}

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
          className="rovertito-composer"
          onSubmit={(event) => {
            event.preventDefault();
            submit(draft);
          }}
        >
          <div className="rovertito-composer-box">
            <button
              type="button"
              className="rovertito-attach"
              disabled
              title="Adjuntar (próximamente)"
              aria-label="Adjuntar (próximamente)"
            >
              <Paperclip aria-hidden />
            </button>
            <input
              id={inputId}
              className="rovertito-composer-input"
              value={draft}
              disabled={showGenerating || !openaiConfigured}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Preguntá lo que quieras sobre el lote…"
              aria-label="Preguntá lo que quieras sobre el lote"
            />
            <button
              type="submit"
              className="rovertito-send"
              disabled={showGenerating || !openaiConfigured || draft.trim().length === 0}
              aria-label={showGenerating ? 'Generando' : 'Enviar'}
            >
              <Send aria-hidden />
            </button>
          </div>

          <div className="rovertito-chip-row">
            {SUGGESTIONS.map((item) => (
              <button
                key={item}
                type="button"
                className="rovertito-chip"
                disabled={showGenerating || !openaiConfigured}
                onClick={() => submit(item)}
              >
                {item}
              </button>
            ))}
          </div>

          {showRetry && (
            <button
              type="button"
              className="button button-secondary"
              disabled={showGenerating || !openaiConfigured || !canRetry}
              onClick={() => {
                const content = draft.trim() || lastUserMessage?.content?.trim();
                if (!content) return;
                submit(content);
              }}
            >
              Reintentar
            </button>
          )}
        </form>
      </div>
    </section>
  );
}

function MessageList({
  messages,
  streamingText,
  isStreaming,
  awaitingPersistedRecovery,
}: {
  messages: ConversationMessage[];
  streamingText: string;
  isStreaming: boolean;
  awaitingPersistedRecovery: boolean;
}) {
  return (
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
            <strong>RoVertito</strong> <span className="badge">recuperando…</span>
          </div>
          <p className="chat-content meta" style={{ margin: 0 }}>
            Actualizando desde el servidor…
          </p>
        </li>
      )}
    </ul>
  );
}
