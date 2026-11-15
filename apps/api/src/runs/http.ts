import type { ApiErrorBody, CreateMissionRunRequest } from '@agrover/contracts';

import { withCors } from '../cors';
import { createMissionRun, getMissionRun, RunServiceError } from './service';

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

async function parseCreateBody(request: Request): Promise<CreateMissionRunRequest | undefined> {
  const contentType = request.headers.get('Content-Type') ?? '';
  if (!contentType.includes('application/json')) {
    return undefined;
  }
  const text = await request.text();
  if (!text.trim()) {
    return undefined;
  }
  const parsed: unknown = JSON.parse(text);
  if (!isPlainObject(parsed)) {
    throw new RequestValidationError('El cuerpo debe ser un objeto JSON');
  }
  if (!('scenarioKey' in parsed) || parsed.scenarioKey === undefined) {
    return {};
  }
  if (typeof parsed.scenarioKey !== 'string') {
    throw new RequestValidationError('scenarioKey debe ser una cadena');
  }
  return { scenarioKey: parsed.scenarioKey };
}

export async function handleCreateRun(request: Request, env: Env): Promise<Response> {
  try {
    const body = await parseCreateBody(request);
    const detail = await createMissionRun(env, body);
    return withCors(Response.json(detail, { status: 201 }), env, request);
  } catch (error) {
    if (error instanceof RunServiceError) {
      return jsonError(error.status, { error: error.message, code: error.code }, env, request);
    }
    if (error instanceof RequestValidationError) {
      return jsonError(400, { error: error.message, code: error.code }, env, request);
    }
    if (error instanceof SyntaxError) {
      return jsonError(400, { error: 'JSON inválido', code: 'invalid_json' }, env, request);
    }
    throw error;
  }
}

export async function handleGetRun(request: Request, env: Env, runId: string): Promise<Response> {
  try {
    const detail = await getMissionRun(env, runId);
    return withCors(Response.json(detail), env, request);
  } catch (error) {
    if (error instanceof RunServiceError) {
      return jsonError(error.status, { error: error.message, code: error.code }, env, request);
    }
    throw error;
  }
}
