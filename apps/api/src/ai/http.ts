import type {
  ApiErrorBody,
  ConversationChannel,
  PostConversationMessageRequest,
} from '@agrover/contracts';

import { withCors } from '../cors';
import { RunServiceError } from '../runs/service';
import {
  DEFAULT_CONVERSATION_CHANNEL,
  getOrCreateConversation,
  isConversationChannel,
  streamConversationMessage,
} from './service';

function jsonError(status: number, body: ApiErrorBody, env: Env, request: Request): Response {
  return withCors(Response.json(body, { status }), env, request);
}

class RequestValidationError extends Error {
  readonly code = 'invalid_request';

  constructor(message: string) {
    super(message);
    this.name = 'RequestValidationError';
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function resolveChannel(
  queryValue: string | null,
  bodyValue: unknown,
): ConversationChannel {
  const candidates = [queryValue, typeof bodyValue === 'string' ? bodyValue : null].filter(
    (value): value is string => typeof value === 'string' && value.trim().length > 0,
  );
  if (candidates.length === 0) {
    return DEFAULT_CONVERSATION_CHANNEL;
  }
  const channel = candidates[0]!.trim();
  if (!isConversationChannel(channel)) {
    throw new RequestValidationError(
      'channel debe ser "dashboard" o "whatsapp_simulated"',
    );
  }
  return channel;
}

async function parseMessageBody(request: Request): Promise<PostConversationMessageRequest> {
  const contentType = request.headers.get('Content-Type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new RequestValidationError('Content-Type debe ser application/json');
  }
  const text = await request.text();
  if (!text.trim()) {
    throw new RequestValidationError('El cuerpo JSON es obligatorio');
  }
  const parsed: unknown = JSON.parse(text);
  if (!isPlainObject(parsed)) {
    throw new RequestValidationError('El cuerpo debe ser un objeto JSON');
  }
  if (typeof parsed.content !== 'string') {
    throw new RequestValidationError('content debe ser una cadena');
  }
  const result: PostConversationMessageRequest = { content: parsed.content };
  if (parsed.channel !== undefined) {
    if (typeof parsed.channel !== 'string' || !isConversationChannel(parsed.channel)) {
      throw new RequestValidationError(
        'channel debe ser "dashboard" o "whatsapp_simulated"',
      );
    }
    result.channel = parsed.channel;
  }
  return result;
}

function handleKnownErrors(error: unknown, env: Env, request: Request): Response | null {
  if (error instanceof RunServiceError) {
    return jsonError(error.status, { error: error.message, code: error.code }, env, request);
  }
  if (error instanceof RequestValidationError) {
    return jsonError(400, { error: error.message, code: error.code }, env, request);
  }
  if (error instanceof SyntaxError) {
    return jsonError(400, { error: 'JSON inválido', code: 'invalid_json' }, env, request);
  }
  return null;
}

export async function handleGetConversation(
  request: Request,
  env: Env,
  runId: string,
): Promise<Response> {
  try {
    const url = new URL(request.url);
    const channel = resolveChannel(url.searchParams.get('channel'), null);
    const body = await getOrCreateConversation(env, runId, channel);
    return withCors(Response.json(body), env, request);
  } catch (error) {
    const known = handleKnownErrors(error, env, request);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function handlePostConversationMessage(
  request: Request,
  env: Env,
  runId: string,
  ctx: ExecutionContext,
): Promise<Response> {
  try {
    const url = new URL(request.url);
    const body = await parseMessageBody(request);
    const channel = resolveChannel(url.searchParams.get('channel'), body.channel);
    const response = await streamConversationMessage(env, runId, body.content, ctx, channel);
    return withCors(response, env, request);
  } catch (error) {
    const known = handleKnownErrors(error, env, request);
    if (known) {
      return known;
    }
    throw error;
  }
}
