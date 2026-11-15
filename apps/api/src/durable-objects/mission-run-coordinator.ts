import { DurableObject } from 'cloudflare:workers';

/**
 * Durable Object por ejecución (runId).
 * T1: registra el vínculo runId (costura para simulación/WebSocket en #5+).
 * El historial canónico permanece en D1.
 */
export class MissionRunCoordinator extends DurableObject<Env> {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      this.ctx.acceptWebSocket(server);
      const runId = (await this.ctx.storage.get<string>('runId')) ?? null;
      server.send(JSON.stringify({ type: 'stub', message: 'MissionRunCoordinator listo', runId }));
      return new Response(null, { status: 101, webSocket: client });
    }

    if (url.pathname.endsWith('/bind') && request.method === 'POST') {
      const body = (await request.json()) as { runId?: string };
      if (!body.runId) {
        return Response.json({ error: 'runId requerido' }, { status: 400 });
      }
      await this.ctx.storage.put('runId', body.runId);
      await this.ctx.storage.put('boundAt', new Date().toISOString());
      return Response.json({ ok: true, runId: body.runId });
    }

    if (url.pathname.endsWith('/ping') || url.pathname === '/') {
      const runId = (await this.ctx.storage.get<string>('runId')) ?? null;
      return Response.json({
        ok: true,
        durableObject: 'MissionRunCoordinator',
        runId,
      });
    }

    return new Response('Not found', { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const text = typeof message === 'string' ? message : '[binary]';
    ws.send(JSON.stringify({ type: 'echo', message: text }));
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string, wasClean: boolean): Promise<void> {
    ws.close(code, wasClean ? reason : 'closed');
  }
}
