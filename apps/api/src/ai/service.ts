import type {
  AiTokenUsage,
  ConversationChannel,
  GetMissionConversationResponse,
  RoveritoSseEvent,
} from '@agrover/contracts';
import {
  createDb,
  findConversationByRunAndChannel,
  findMissionRunById,
  insertConversation,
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
import { normalizeTokenUsage } from './usage';

export const DEFAULT_CONVERSATION_CHANNEL: ConversationChannel = 'dashboard';

function modelFromEnv(env: Env): string {
  const configured = env.ROVERTITO_MODEL?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_ROVERTITO_MODEL;
}

export function isOpenAiConfigured(env: Env): boolean {
  return Boolean(env.OPENAI_API_KEY && env.OPENAI_API_KEY.trim().length > 0);
}

export function isConversationChannel(value: string): value is ConversationChannel {
  return value === 'dashboard' || value === 'whatsapp_simulated';
}

export async function getOrCreateConversation(
  env: Env,
  runId: string,
  channel: ConversationChannel = DEFAULT_CONVERSATION_CHANNEL,
): Promise<GetMissionConversationResponse> {
  const db = createDb(env.DB);
  const run = await findMissionRunById(db, runId);
  if (!run) {
    throw new RunServiceError('Ejecución no encontrada', 404, 'run_not_found');
  }

  const now = new Date();
  let conversation = await findConversationByRunAndChannel(db, runId, channel);
  if (!conversation) {
    conversation = await insertConversation(db, {
      id: crypto.randomUUID(),
      runId,
      channel,
      createdAt: now,
      updatedAt: now,
    });
  }

  const messages = await listMessagesByConversation(db, conversation.id);
  return {
    conversation: rowToMissionConversation(conversation, messages),
    openaiConfigured: isOpenAiConfigured(env),
    model: modelFromEnv(env),
  };
}

/** @deprecated Preferí getOrCreateConversation con canal explícito. */
export async function getOrCreateDashboardConversation(
  env: Env,
  runId: string,
): Promise<GetMissionConversationResponse> {
  return getOrCreateConversation(env, runId, DEFAULT_CONVERSATION_CHANNEL);
}

function encodeSseData(payload: unknown): Uint8Array {
  const encoder = new TextEncoder();
  return encoder.encode(`data: ${JSON.stringify(payload)}\n\n`);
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
 * Persiste la consulta, genera la respuesta con RoVertito y emite SSE
 * (meta propia + chunks TanStack AI). Actualiza el mensaje asistente al cerrar.
 * El canal sólo aísla el hilo; las herramientas consultan los mismos registros.
 */
export async function streamConversationMessage(
  env: Env,
  runId: string,
  content: string,
  channel: ConversationChannel = DEFAULT_CONVERSATION_CHANNEL,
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
  const run = await findMissionRunById(db, runId);
  if (!run) {
    throw new RunServiceError('Ejecución no encontrada', 404, 'run_not_found');
  }

  const now = new Date();
  let conversation = await findConversationByRunAndChannel(db, runId, channel);
  if (!conversation) {
    conversation = await insertConversation(db, {
      id: crypto.randomUUID(),
      runId,
      channel,
      createdAt: now,
      updatedAt: now,
    });
  }

  const priorRows = await listMessagesByConversation(db, conversation.id);
  const history: ChatTurnMessage[] = priorRows
    .filter((row) => row.role === 'user' || row.role === 'assistant')
    .filter((row) => row.status === 'complete' && row.content.trim().length > 0)
    .map((row) => ({
      role: row.role as 'user' | 'assistant',
      content: row.content,
    }));

  const userMessage = await insertMessage(db, {
    id: crypto.randomUUID(),
    conversationId: conversation.id,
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
    conversationId: conversation.id,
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

  await touchConversation(db, conversation.id, now);

  const dataAccess = createMissionDataAccess(env, runId);
  const config = resolveRoveritoConfig({ model });
  const { stream } = createRoveritoChatStream({
    apiKey: env.OPENAI_API_KEY!,
    dataAccess,
    history,
    userMessage: trimmed,
    threadId: conversation.id,
    config,
  });

  const conversationId = conversation.id;
  const userMessageId = userMessage.id;
  const assistantMessageId = assistantMessage.id;

  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      const meta: RoveritoSseEvent = {
        type: 'rovertito.meta',
        conversationId,
        userMessageId,
        assistantMessageId,
        model,
      };
      controller.enqueue(encodeSseData(meta));

      let assembled = '';
      let lastUsage: AiTokenUsage | null = null;
      let terminalStatus: 'complete' | 'failed' | 'interrupted' = 'complete';
      let terminalError: { code: string; message: string } | null = null;

      try {
        for await (const chunk of stream) {
          const type = readChunkType(chunk);
          if (type === 'TEXT_MESSAGE_CONTENT') {
            assembled += readChunkDelta(chunk);
          }
          if (type === 'RUN_FINISHED') {
            const usage = readChunkUsage(chunk);
            if (usage) {
              lastUsage = usage;
            }
          }
          if (type === 'RUN_ERROR') {
            terminalStatus = 'failed';
            terminalError = readChunkError(chunk);
          }
          controller.enqueue(encodeSseData(chunk));
        }
      } catch (error) {
        terminalStatus = 'failed';
        terminalError = {
          code: 'stream_error',
          message:
            error instanceof Error
              ? error.message
              : 'La generación se interrumpió por un error técnico',
        };
        controller.enqueue(
          encodeSseData({
            type: 'RUN_ERROR',
            message: terminalError.message,
            code: terminalError.code,
          }),
        );
      }

      const finishedAt = new Date();
      try {
        await updateMessage(db, assistantMessageId, {
          content: assembled,
          status: terminalStatus,
          provenance: 'ai_interpretation',
          model,
          usageJson: lastUsage ? JSON.stringify(lastUsage) : null,
          errorJson: terminalError ? JSON.stringify(terminalError) : null,
          updatedAt: finishedAt,
        });
        await touchConversation(db, conversationId, finishedAt);

        if (lastUsage) {
          console.info(
            JSON.stringify({
              type: 'rovertito.usage',
              runId,
              conversationId,
              channel,
              model,
              usage: lastUsage,
              status: terminalStatus,
            }),
          );
        }
      } catch (persistError) {
        console.error('No se pudo persistir el mensaje asistente', persistError);
      }

      const statusEvent: RoveritoSseEvent = {
        type: 'rovertito.status',
        status: terminalStatus,
        usage: lastUsage,
        error: terminalError,
      };
      controller.enqueue(encodeSseData(statusEvent));
      controller.close();
    },
  });

  return new Response(readable, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Conversation-Id': conversationId,
      'X-Conversation-Channel': channel,
      'X-User-Message-Id': userMessageId,
      'X-Assistant-Message-Id': assistantMessageId,
      'X-Roverito-Model': model,
    },
  });
}
