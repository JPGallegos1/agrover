import type { HealthResponse } from '@agrover/contracts';
import {
  DEFAULT_ROVERTITO_MODEL,
  ROVERTITO_PACKAGE,
} from '@agrover/rovertito';

import {
  handleGetEventAnalysis,
  handleListEventAnalyses,
  handleRetryEventAnalysis,
} from './ai/event-analysis-http';
import { handleGetConversation, handlePostConversationMessage } from './ai/http';
import { isOpenAiConfigured } from './ai/service';
import { corsHeaders, withCors } from './cors';
import { MissionRunCoordinator } from './durable-objects/mission-run-coordinator';
import { handleGetEvidence } from './evidence/http';
import {
  handleCreateRun,
  handleGetAvailableContext,
  handleGetNotice,
  handleGetPowerContext,
  handleGetRun,
  handleListNotices,
  handleListObservations,
  handleStartRun,
} from './runs/http';
import { isAllowedWebSocketOrigin } from './ws-origin';

export { MissionRunCoordinator };

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env, request) });
    }

    const url = new URL(request.url);

    if (url.pathname === '/health') {
      const body: HealthResponse = {
        status: 'ok',
        service: 'api',
        time: new Date().toISOString(),
      };
      return withCors(Response.json(body), env, request);
    }

    // Estado de RoVertito sin exponer secretos.
    if (url.pathname === '/ai/status') {
      return withCors(
        Response.json({
          package: ROVERTITO_PACKAGE,
          openaiConfigured: isOpenAiConfigured(env),
          model: env.ROVERTITO_MODEL?.trim() || DEFAULT_ROVERTITO_MODEL,
        }),
        env,
        request,
      );
    }

    if (url.pathname === '/runs' && request.method === 'POST') {
      return handleCreateRun(request, env);
    }

    const runStartMatch = url.pathname.match(/^\/runs\/([^/]+)\/start$/);
    if (runStartMatch && request.method === 'POST') {
      const runId = decodeURIComponent(runStartMatch[1] ?? '');
      return handleStartRun(request, env, runId);
    }

    const runObservationsMatch = url.pathname.match(/^\/runs\/([^/]+)\/observations$/);
    if (runObservationsMatch && request.method === 'GET') {
      const runId = decodeURIComponent(runObservationsMatch[1] ?? '');
      return handleListObservations(request, env, runId);
    }

    const runAvailableContextMatch = url.pathname.match(/^\/runs\/([^/]+)\/available-context$/);
    if (runAvailableContextMatch && request.method === 'GET') {
      const runId = decodeURIComponent(runAvailableContextMatch[1] ?? '');
      return handleGetAvailableContext(request, env, runId);
    }

    const runConversationMessageMatch = url.pathname.match(
      /^\/runs\/([^/]+)\/conversation\/messages$/,
    );
    if (runConversationMessageMatch && request.method === 'POST') {
      const runId = decodeURIComponent(runConversationMessageMatch[1] ?? '');
      return handlePostConversationMessage(request, env, runId, ctx);
    }

    const runConversationMatch = url.pathname.match(/^\/runs\/([^/]+)\/conversation$/);
    if (runConversationMatch && request.method === 'GET') {
      const runId = decodeURIComponent(runConversationMatch[1] ?? '');
      return handleGetConversation(request, env, runId);
    }

    const runPowerContextMatch = url.pathname.match(/^\/runs\/([^/]+)\/power-context$/);
    if (runPowerContextMatch && request.method === 'GET') {
      const runId = decodeURIComponent(runPowerContextMatch[1] ?? '');
      return handleGetPowerContext(request, env, runId);
    }

    const runNoticeAnalysisRetryMatch = url.pathname.match(
      /^\/runs\/([^/]+)\/notices\/([^/]+)\/analysis\/retry$/,
    );
    if (runNoticeAnalysisRetryMatch && request.method === 'POST') {
      const runId = decodeURIComponent(runNoticeAnalysisRetryMatch[1] ?? '');
      const noticeId = decodeURIComponent(runNoticeAnalysisRetryMatch[2] ?? '');
      return handleRetryEventAnalysis(request, env, runId, noticeId);
    }

    const runNoticeAnalysisMatch = url.pathname.match(
      /^\/runs\/([^/]+)\/notices\/([^/]+)\/analysis$/,
    );
    if (runNoticeAnalysisMatch && request.method === 'GET') {
      const runId = decodeURIComponent(runNoticeAnalysisMatch[1] ?? '');
      const noticeId = decodeURIComponent(runNoticeAnalysisMatch[2] ?? '');
      return handleGetEventAnalysis(request, env, runId, noticeId);
    }

    const runAnalysesMatch = url.pathname.match(/^\/runs\/([^/]+)\/analyses$/);
    if (runAnalysesMatch && request.method === 'GET') {
      const runId = decodeURIComponent(runAnalysesMatch[1] ?? '');
      return handleListEventAnalyses(request, env, runId);
    }

    const runNoticeGetMatch = url.pathname.match(/^\/runs\/([^/]+)\/notices\/([^/]+)$/);
    if (runNoticeGetMatch && request.method === 'GET') {
      const runId = decodeURIComponent(runNoticeGetMatch[1] ?? '');
      const noticeId = decodeURIComponent(runNoticeGetMatch[2] ?? '');
      return handleGetNotice(request, env, runId, noticeId);
    }

    const runNoticesMatch = url.pathname.match(/^\/runs\/([^/]+)\/notices$/);
    if (runNoticesMatch && request.method === 'GET') {
      const runId = decodeURIComponent(runNoticesMatch[1] ?? '');
      return handleListNotices(request, env, runId);
    }

    const evidenceMatch = url.pathname.match(/^\/evidence\/([^/]+)$/);
    if (evidenceMatch && request.method === 'GET') {
      const evidenceId = decodeURIComponent(evidenceMatch[1] ?? '');
      return handleGetEvidence(request, env, evidenceId);
    }

    const runGetMatch = url.pathname.match(/^\/runs\/([^/]+)$/);
    if (runGetMatch && request.method === 'GET') {
      const runId = decodeURIComponent(runGetMatch[1] ?? '');
      return handleGetRun(request, env, runId);
    }

    // WebSocket hacia el DO de una ejecución: /runs/:runId/ws
    const runWsMatch = url.pathname.match(/^\/runs\/([^/]+)\/ws$/);
    if (runWsMatch) {
      if (!isAllowedWebSocketOrigin(env, request)) {
        return withCors(new Response('Origen WebSocket no permitido', { status: 403 }), env, request);
      }
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
        return withCors(new Response('Se esperaba Upgrade: websocket', { status: 426 }), env, request);
      }
      const runId = decodeURIComponent(runWsMatch[1] ?? '');
      const id = env.MISSION_RUN.idFromName(runId);
      const stub = env.MISSION_RUN.get(id);
      return stub.fetch(request);
    }

    // Ping HTTP al DO (útil en smoke tests locales)
    const runPingMatch = url.pathname.match(/^\/runs\/([^/]+)\/ping$/);
    if (runPingMatch && request.method === 'GET') {
      const runId = decodeURIComponent(runPingMatch[1] ?? '');
      const id = env.MISSION_RUN.idFromName(runId);
      const stub = env.MISSION_RUN.get(id);
      const response = await stub.fetch(new Request('https://do/ping'));
      return withCors(response, env, request);
    }

    return withCors(new Response('Not found', { status: 404 }), env, request);
  },
} satisfies ExportedHandler<Env>;
