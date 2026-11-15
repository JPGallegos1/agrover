import type { ApiErrorBody, PostConversationMessageRequest } from '@agrover/contracts';

import { withCors } from '../cors';
import { RunServiceError } from '../runs/service';
import { getOrCreateDashboardConversation, streamConversationMessage } from './service';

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
  return { content: parsed.content };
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
    const body = await getOrCreateDashboardConversation(env, runId);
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
    const body = await parseMessageBody(request);
    const response = await streamConversationMessage(env, runId, body.content, ctx);
    return withCors(response, env, request);
  } catch (error) {
    const known = handleKnownErrors(error, env, request);
    if (known) {
      return known;
    }
    throw error;
  }
}
