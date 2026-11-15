import type { ApiErrorBody, CreateMissionRunRequest } from '@agrover/contracts';

import { withCors } from '../cors';
import { createMissionRun, getMissionRun, RunServiceError } from './service';

function jsonError(status: number, body: ApiErrorBody, env: Env, request: Request): Response {
  return withCors(Response.json(body, { status }), env, request);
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
  const parsed = JSON.parse(text) as CreateMissionRunRequest;
  return parsed;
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
