import type {
  AiTokenUsage,
  GetMissionConversationResponse,
  RoveritoSseEvent,
} from '@agrover/contracts';
import {
  createDb,
  ensureConversationForRunChannel,
  findMissionRunById,
  insertMessage,
  listMessagesByConversation,
  touchConversation,
  updateMessage,
} from '@agrover/db';
import {
  createRoveritoChatStream,
  DEFAULT_ROVERTITO_MODEL,
  resolveRoveritoConfig,
  type ChatTurnMessage,
} from '@agrover/rovertito';

import { RunServiceError } from '../runs/service';
import { createMissionDataAccess } from './data-access';
import { rowToMissionConversation } from './serialize';
import { accumulateTokenUsage, normalizeTokenUsage } from './usage';

const DASHBOARD_CHANNEL = 'dashboard';

/**
 * Mensajes `streaming` sin actualización reciente se marcan interrupted al GET/recargar.
 * Umbral corto: tras reload la UI no queda colgada esperando un waitUntil ya muerto.
 */
export const ABANDONED_STREAMING_MS = 20_000;

const CLIENT_DISCONNECTED_ERROR = {
  code: 'client_disconnected',
  message:
    'La generación se interrumpió porque el cliente cerró el stream. El contenido parcial queda guardado; no se reanuda cada chunk.',
} as const;

function modelFromEnv(env: Env): string {
  const configured = env.ROVERTITO_MODEL?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_ROVERTITO_MODEL;
}

export function isOpenAiConfigured(env: Env): boolean {
  return Boolean(env.OPENAI_API_KEY && env.OPENAI_API_KEY.trim().length > 0);
}

async function ensureDashboardConversation(
  env: Env,
  runId: string,
): Promise<{ conversationId: string; createdAt: Date; updatedAt: Date }> {
  const db = createDb(env.DB);
  const run = await findMissionRunById(db, runId);
  if (!run) {
    throw new RunServiceError('Ejecución no encontrada', 404, 'run_not_found');
  }

  const now = new Date();
  const conversation = await ensureConversationForRunChannel(db, {
    id: crypto.randomUUID(),
    runId,
    channel: DASHBOARD_CHANNEL,
    createdAt: now,
    updatedAt: now,
  });
  return {
    conversationId: conversation.id,
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
  };
}

/**
 * Si el Worker se cortó antes del finally (sin waitUntil efectivo),
 * al recargar la conversación reconciliamos mensajes `streaming` abandonados.
 */
async function reconcileAbandonedStreaming(
  db: ReturnType<typeof createDb>,
  conversationId: string,
  now: Date = new Date(),
): Promise<void> {
  const messages = await listMessagesByConversation(db, conversationId);
  const cutoff = now.getTime() - ABANDONED_STREAMING_MS;
  for (const message of messages) {
    if (message.status !== 'streaming') {
      continue;
    }
    if (message.updatedAt.getTime() > cutoff) {
      continue;
    }
    await updateMessage(db, message.id, {
      status: 'interrupted',
      errorJson: JSON.stringify({
        code: 'generation_abandoned',
        message:
          'La generación quedó en streaming sin cierre terminal (p. ej. desconexión del Worker). Se marca como interrumpida al recargar; el contenido parcial se conserva.',
      }),
      updatedAt: now,
    });
  }
}

export async function getOrCreateDashboardConversation(
  env: Env,
  runId: string,
): Promise<GetMissionConversationResponse> {
  const db = createDb(env.DB);
  const ensured = await ensureDashboardConversation(env, runId);
  await reconcileAbandonedStreaming(db, ensured.conversationId);
  const conversation = {
    id: ensured.conversationId,
    runId,
    channel: DASHBOARD_CHANNEL,
    createdAt: ensured.createdAt,
    updatedAt: ensured.updatedAt,
  };
  const messages = await listMessagesByConversation(db, ensured.conversationId);
  return {
    conversation: rowToMissionConversation(conversation, messages),
    openaiConfigured: isOpenAiConfigured(env),
    model: modelFromEnv(env),
  };
}

function encodeSseData(payload: unknown): Uint8Array {
  const encoder = new TextEncoder();
  return encoder.encode(`data: ${JSON.stringify(payload)}\n\n`);
}

function isClientDisconnectError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const message = error.message.toLowerCase();
  return (
    message.includes('controller is already closed') ||
    message.includes('invalid state') ||
    message.includes('writablestream is closed') ||
    message.includes('networkerror') ||
    message.includes('aborted')
  );
}

function readChunkType(chunk: unknown): string | null {
  if (typeof chunk !== 'object' || chunk === null) {
    return null;
  }
  const type = (chunk as { type?: unknown }).type;
  return typeof type === 'string' ? type : null;
}

function readChunkDelta(chunk: unknown): string {
  if (typeof chunk !== 'object' || chunk === null) {
    return '';
  }
  const delta = (chunk as { delta?: unknown }).delta;
  return typeof delta === 'string' ? delta : '';
}

function readChunkUsage(chunk: unknown): AiTokenUsage | null {
  if (typeof chunk !== 'object' || chunk === null) {
    return null;
  }
  return normalizeTokenUsage((chunk as { usage?: unknown }).usage);
}

function readChunkError(chunk: unknown): { code: string; message: string } {
  if (typeof chunk !== 'object' || chunk === null) {
    return { code: 'provider_error', message: 'Error desconocido del proveedor' };
  }
  const record = chunk as { error?: unknown; message?: unknown; code?: unknown };
  if (typeof record.message === 'string' && record.message.length > 0) {
    return {
      code: typeof record.code === 'string' ? record.code : 'provider_error',
      message: record.message,
    };
  }
  if (typeof record.error === 'string') {
    return { code: 'provider_error', message: record.error };
  }
  if (typeof record.error === 'object' && record.error !== null) {
    const nested = record.error as { message?: unknown; code?: unknown };
    return {
      code: typeof nested.code === 'string' ? nested.code : 'provider_error',
      message:
        typeof nested.message === 'string'
          ? nested.message
          : 'Error del proveedor de IA',
    };
  }
  return { code: 'provider_error', message: 'Error del proveedor de IA' };
}

/**
 * Marca interrupted/client_disconnected sólo si aún no hay un fallo terminal.
 */
function markClientDisconnected(state: {
  terminalStatus: 'complete' | 'failed' | 'interrupted';
  terminalError: { code: string; message: string } | null;
}): void {
  if (state.terminalStatus !== 'complete') {
    return;
  }
  state.terminalStatus = 'interrupted';
  state.terminalError = { ...CLIENT_DISCONNECTED_ERROR };
}

/**
 * Persiste la consulta, genera la respuesta con RoVertito y emite SSE
 * (meta propia + chunks TanStack AI). Actualiza el mensaje asistente al cerrar.
 * `ctx.waitUntil` mantiene la generación/persistencia aunque el cliente desconecte.
 */
export async function streamConversationMessage(
  env: Env,
  runId: string,
  content: string,
  ctx: ExecutionContext,
): Promise<Response> {
  const trimmed = content.trim();
  if (!trimmed) {
    throw new RunServiceError('El mensaje no puede estar vacío', 400, 'empty_message');
  }

  if (!isOpenAiConfigured(env)) {
    throw new RunServiceError(
      'OPENAI_API_KEY no está configurada en el Worker. Configurala en apps/api/.dev.vars para desarrollo local o como secret de Wrangler. La misión y el dashboard siguen disponibles sin IA.',
      503,
      'openai_not_configured',
    );
  }

  const db = createDb(env.DB);
  const ensured = await ensureDashboardConversation(env, runId);
  const conversationId = ensured.conversationId;

  const now = new Date();
  const priorRows = await listMessagesByConversation(db, conversationId);
  const history: ChatTurnMessage[] = priorRows
    .filter((row) => row.role === 'user' || row.role === 'assistant')
    .filter((row) => row.status === 'complete' && row.content.trim().length > 0)
    .map((row) => ({
      role: row.role as 'user' | 'assistant',
      content: row.content,
    }));

  const userMessage = await insertMessage(db, {
    id: crypto.randomUUID(),
    conversationId,
    role: 'user',
    content: trimmed,
    status: 'complete',
    provenance: null,
    model: null,
    usageJson: null,
    errorJson: null,
    createdAt: now,
    updatedAt: now,
  });

  const model = modelFromEnv(env);
  const assistantMessage = await insertMessage(db, {
    id: crypto.randomUUID(),
    conversationId,
    role: 'assistant',
    content: '',
    status: 'streaming',
    provenance: 'ai_interpretation',
    model,
    usageJson: null,
    errorJson: null,
    createdAt: now,
    updatedAt: now,
  });

  await touchConversation(db, conversationId, now);

  const dataAccess = createMissionDataAccess(env, runId);
  const config = resolveRoveritoConfig({ model });
  const { stream } = createRoveritoChatStream({
    apiKey: env.OPENAI_API_KEY!,
    dataAccess,
    history,
    userMessage: trimmed,
    threadId: conversationId,
    config,
  });

  const userMessageId = userMessage.id;
  const assistantMessageId = assistantMessage.id;

  let resolveGeneration!: () => void;
  const generationDone = new Promise<void>((resolve) => {
    resolveGeneration = resolve;
  });

  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      let clientOpen = true;
      const safeEnqueue = (payload: unknown): boolean => {
        if (!clientOpen) {
          return false;
        }
        try {
          controller.enqueue(encodeSseData(payload));
          return true;
        } catch (error) {
          clientOpen = false;
          if (!isClientDisconnectError(error)) {
            console.error('No se pudo escribir en el stream SSE', error);
          }
          return false;
        }
      };
      const safeClose = (): void => {
        if (!clientOpen) {
          return;
        }
        try {
          controller.close();
        } catch {
          // El cliente ya cerró.
        }
        clientOpen = false;
      };

      const meta: RoveritoSseEvent = {
        type: 'rovertito.meta',
        conversationId,
        userMessageId,
        assistantMessageId,
        model,
      };
      safeEnqueue(meta);

      let assembled = '';
      let accumulatedUsage: AiTokenUsage | null = null;
      const terminal = {
        terminalStatus: 'complete' as 'complete' | 'failed' | 'interrupted',
        terminalError: null as { code: string; message: string } | null,
      };

      try {
        for await (const chunk of stream) {
          const type = readChunkType(chunk);
          if (type === 'TEXT_MESSAGE_CONTENT') {
            assembled += readChunkDelta(chunk);
          }
          if (type === 'RUN_FINISHED') {
            accumulatedUsage = accumulateTokenUsage(accumulatedUsage, readChunkUsage(chunk));
          }
          if (type === 'RUN_ERROR') {
            terminal.terminalStatus = 'failed';
            terminal.terminalError = readChunkError(chunk);
          }
          if (!safeEnqueue(chunk) && terminal.terminalStatus === 'complete') {
            // Cliente canceló: seguimos acumulando hasta cerrar el generador.
            markClientDisconnected(terminal);
          }
        }
      } catch (error) {
        if (isClientDisconnectError(error) || !clientOpen) {
          markClientDisconnected(terminal);
        } else {
          terminal.terminalStatus = 'failed';
          terminal.terminalError = {
            code: 'stream_error',
            message:
              error instanceof Error
                ? error.message
                : 'La generación se interrumpió por un error técnico',
          };
          safeEnqueue({
            type: 'RUN_ERROR',
            message: terminal.terminalError.message,
            code: terminal.terminalError.code,
          });
        }
      } finally {
        // Persistencia independiente del éxito al escribir al cliente.
        const finishedAt = new Date();
        try {
          await updateMessage(db, assistantMessageId, {
            content: assembled,
            status: terminal.terminalStatus,
            provenance: 'ai_interpretation',
            model,
            usageJson: accumulatedUsage ? JSON.stringify(accumulatedUsage) : null,
            errorJson: terminal.terminalError ? JSON.stringify(terminal.terminalError) : null,
            updatedAt: finishedAt,
          });
          await touchConversation(db, conversationId, finishedAt);

          if (accumulatedUsage) {
            console.info(
              JSON.stringify({
                type: 'rovertito.usage',
                runId,
                conversationId,
                model,
                usage: accumulatedUsage,
                status: terminal.terminalStatus,
              }),
            );
          }
        } catch (persistError) {
          console.error('No se pudo persistir el mensaje asistente', persistError);
        }

        const statusEvent: RoveritoSseEvent = {
          type: 'rovertito.status',
          status: terminal.terminalStatus,
          usage: accumulatedUsage,
          error: terminal.terminalError,
        };
        safeEnqueue(statusEvent);
        safeClose();
        resolveGeneration();
      }
    },
  });

  // Mantiene la isolate hasta persistir, aunque el cliente cierre el SSE.
  ctx.waitUntil(generationDone);

  return new Response(readable, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Conversation-Id': conversationId,
      'X-User-Message-Id': userMessageId,
      'X-Assistant-Message-Id': assistantMessageId,
      'X-Roverito-Model': model,
    },
  });
}
