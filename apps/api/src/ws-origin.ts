import { getAllowedOrigin } from './cors';

/**
 * Stub de validación de origen para WebSockets.
 * Rechaza conexiones cuyo Origin no coincida con el dashboard configurado.
 */
export function isAllowedWebSocketOrigin(env: Env, request: Request): boolean {
  const origin = request.headers.get('Origin');
  return getAllowedOrigin(env, origin) !== null;
}
