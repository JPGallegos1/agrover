import type { ApiErrorBody, CreateMissionRunRequest } from '@agrover/contracts';

import { withCors } from '../cors';
import {
  createMissionRun,
  getMissionAvailableContext,
  getMissionNotice,
  getMissionPowerContext,
  getMissionRun,
  listMissionNotices,
  listMissionObservations,
  RunServiceError,
  startMissionRun,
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

export async function handleCreateRun(request: Request, env: Env): Promise<Response> {
  try {
    const body = await parseCreateBody(request);
    const detail = await createMissionRun(env, body);
    return withCors(Response.json(detail, { status: 201 }), env, request);
  } catch (error) {
    const known = handleKnownErrors(error, env, request);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function handleGetRun(request: Request, env: Env, runId: string): Promise<Response> {
  try {
    const detail = await getMissionRun(env, runId);
    return withCors(Response.json(detail), env, request);
  } catch (error) {
    const known = handleKnownErrors(error, env, request);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function handleStartRun(request: Request, env: Env, runId: string): Promise<Response> {
  try {
    const detail = await startMissionRun(env, runId);
    return withCors(Response.json(detail), env, request);
  } catch (error) {
    const known = handleKnownErrors(error, env, request);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function handleListObservations(
  request: Request,
  env: Env,
  runId: string,
): Promise<Response> {
  try {
    const url = new URL(request.url);
    const afterRaw = url.searchParams.get('afterSequence');
    let afterSequence = 0;
    if (afterRaw !== null) {
      afterSequence = Number(afterRaw);
      if (!Number.isInteger(afterSequence) || afterSequence < 0) {
        throw new RequestValidationError('afterSequence debe ser un entero ≥ 0');
      }
    }
    const body = await listMissionObservations(env, runId, afterSequence);
    return withCors(Response.json(body), env, request);
  } catch (error) {
    const known = handleKnownErrors(error, env, request);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function handleListNotices(
  request: Request,
  env: Env,
  runId: string,
): Promise<Response> {
  try {
    const body = await listMissionNotices(env, runId);
    return withCors(Response.json(body), env, request);
  } catch (error) {
    const known = handleKnownErrors(error, env, request);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function handleGetNotice(
  request: Request,
  env: Env,
  runId: string,
  noticeId: string,
): Promise<Response> {
  try {
    const body = await getMissionNotice(env, runId, noticeId);
    return withCors(Response.json(body), env, request);
  } catch (error) {
    const known = handleKnownErrors(error, env, request);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function handleGetAvailableContext(
  request: Request,
  env: Env,
  runId: string,
): Promise<Response> {
  try {
    const body = await getMissionAvailableContext(env, runId);
    return withCors(Response.json(body), env, request);
  } catch (error) {
    const known = handleKnownErrors(error, env, request);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function handleGetPowerContext(
  request: Request,
  env: Env,
  runId: string,
): Promise<Response> {
  try {
    const body = await getMissionPowerContext(env, runId);
    return withCors(Response.json(body), env, request);
  } catch (error) {
    const known = handleKnownErrors(error, env, request);
    if (known) {
      return known;
    }
    throw error;
  }
}
