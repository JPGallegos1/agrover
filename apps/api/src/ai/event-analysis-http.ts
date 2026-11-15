import type { ApiErrorBody } from '@agrover/contracts';

import { withCors } from '../cors';
import { RunServiceError } from '../runs/service';
import {
  getEventAnalysisForNotice,
  listEventAnalysesForRun,
  retryEventAnalysisForNotice,
} from './event-analysis';

function jsonError(status: number, body: ApiErrorBody, env: Env, request: Request): Response {
  return withCors(Response.json(body, { status }), env, request);
}

function handleKnownErrors(error: unknown, env: Env, request: Request): Response | null {
  if (error instanceof RunServiceError) {
    return jsonError(error.status, { error: error.message, code: error.code }, env, request);
  }
  return null;
}

export async function handleListEventAnalyses(
  request: Request,
  env: Env,
  runId: string,
): Promise<Response> {
  try {
    const body = await listEventAnalysesForRun(env, runId);
    return withCors(Response.json(body), env, request);
  } catch (error) {
    const known = handleKnownErrors(error, env, request);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function handleGetEventAnalysis(
  request: Request,
  env: Env,
  runId: string,
  noticeId: string,
): Promise<Response> {
  try {
    const body = await getEventAnalysisForNotice(env, runId, noticeId);
    return withCors(Response.json(body), env, request);
  } catch (error) {
    const known = handleKnownErrors(error, env, request);
    if (known) {
      return known;
    }
    throw error;
  }
}

export async function handleRetryEventAnalysis(
  request: Request,
  env: Env,
  runId: string,
  noticeId: string,
): Promise<Response> {
  try {
    const body = await retryEventAnalysisForNotice(env, runId, noticeId);
    return withCors(Response.json(body), env, request);
  } catch (error) {
    const known = handleKnownErrors(error, env, request);
    if (known) {
      return known;
    }
    throw error;
  }
}
