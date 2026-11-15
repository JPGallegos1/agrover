import { getAllowedOrigin } from './cors';

/**
 * WebSocket origin-validation stub.
 * Rejects connections whose Origin does not match the configured dashboard.
 */
export function isAllowedWebSocketOrigin(env: Env, request: Request): boolean {
  const origin = request.headers.get('Origin');
  return getAllowedOrigin(env, origin) !== null;
}
