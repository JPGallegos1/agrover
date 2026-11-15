import { DurableObject } from 'cloudflare:workers';

/**
 * Stub del Durable Object por ejecución (runId).
 * Coordinará simulación, alarmas y fanout WebSocket en entregas posteriores.
 */
export class MissionRunCoordinator extends DurableObject<Env> {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      this.ctx.acceptWebSocket(server);
      server.send(JSON.stringify({ type: 'stub', message: 'MissionRunCoordinator listo' }));
      return new Response(null, { status: 101, webSocket: client });
    }


    if (url.pathname.endsWith('/ping') || url.pathname === '/') {
      return Response.json({
        ok: true,
        durableObject: 'MissionRunCoordinator',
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
