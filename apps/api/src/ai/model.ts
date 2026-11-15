import { DEFAULT_ROVERTITO_MODEL } from '@agrover/rovertito';

/** Modelo RoVertito desde env del Worker (chat y análisis de eventos). */
export function modelFromEnv(env: Env): string {
  const configured = env.ROVERTITO_MODEL?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_ROVERTITO_MODEL;
}
