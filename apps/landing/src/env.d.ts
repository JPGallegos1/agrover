/// <reference types="@cloudflare/workers-types" />

interface Env {
  ASSETS: Fetcher;
  /** Destinatario de los leads (var pública en wrangler). */
  CONTACT_TO: string;
  /**
   * Site key de Turnstile (var pública). Vacío = widget desactivado.
   * Se expone al cliente vía GET /api/config.
   */
  TURNSTILE_SITE_KEY: string;
  /** Secret de Turnstile (wrangler secret). Si está seteado, se exige el token. */
  TURNSTILE_SECRET_KEY?: string;
  /** API key de Resend (wrangler secret). Nunca commitear. */
  RESEND_API_KEY?: string;
}
