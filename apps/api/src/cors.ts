/** Allowed CORS origins (dashboard), configurable through the environment. */

export function getAllowedOrigin(env: Env, requestOrigin: string | null): string | null {
  const configured = env.DASHBOARD_ORIGIN?.split(',').map((origin) => origin.trim()) ?? [];
  if (!requestOrigin) {
    return configured[0] ?? null;
  }
  if (configured.includes(requestOrigin)) {
    return requestOrigin;
  }
  return null;
}

export function corsHeaders(env: Env, request: Request): HeadersInit {
  const origin = getAllowedOrigin(env, request.headers.get('Origin'));
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Vary'] = 'Origin';
  }
  return headers;
}

export function withCors(response: Response, env: Env, request: Request): Response {
  const headers = new Headers(response.headers);
  const extra = corsHeaders(env, request);
  for (const [key, value] of Object.entries(extra)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
