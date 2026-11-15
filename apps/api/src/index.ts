import type { HealthResponse } from '@agrover/contracts';
import { ROVERTITO_PACKAGE } from '@agrover/rovertito';

import { corsHeaders, withCors } from './cors';
import { MissionRunCoordinator } from './durable-objects/mission-run-coordinator';
import { handleCreateRun, handleGetRun, handleListRuns, handleListScenarios } from './runs';
import { isAllowedWebSocketOrigin } from './ws-origin';

export { MissionRunCoordinator };

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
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

    // Stub: confirma que el paquete de servidor está disponible sin exponer secretos.
    if (url.pathname === '/ai/status') {
      return withCors(
        Response.json({
          package: ROVERTITO_PACKAGE,
          openaiConfigured: Boolean(env.OPENAI_API_KEY),
        }),
        env,
        request,
      );
    }

    if (url.pathname === '/scenarios' && request.method === 'GET') {
      return withCors(handleListScenarios(), env, request);
    }

    if (url.pathname === '/runs') {
      if (request.method === 'POST') {
        return withCors(await handleCreateRun(request, env), env, request);
      }
      if (request.method === 'GET') {
        return withCors(await handleListRuns(env), env, request);
      }
    }

    const runMatch = url.pathname.match(/^\/runs\/([^/]+)$/);
    if (runMatch && request.method === 'GET') {
      return withCors(await handleGetRun(decodeURIComponent(runMatch[1] ?? ''), env), env, request);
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
