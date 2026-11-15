/**
 * Ventana de corte de comunicación del rover en el guion demo (T4 / ADR-0005).
 * La misión predefinida sigue capturando; la plataforma sólo recibe al recuperar.
 *
 * Pasos 0–2: enlace conectado.
 * Pasos 3–5: corte (incluye el indicio de daño del guion en el paso 4).
 * Paso 6+: recuperación y entrega de pendientes; contingencia en el paso 6.
 */

/** Primer paso (0-based) inclusive del corte simulado. */
export const DEMO_DISCONNECT_START_STEP_INDEX = 3;
/** Último paso (0-based) inclusive del corte simulado. */
export const DEMO_DISCONNECT_END_STEP_INDEX = 5;

export function isDisconnectedStep(stepIndex: number): boolean {
  return (
    stepIndex >= DEMO_DISCONNECT_START_STEP_INDEX &&
    stepIndex <= DEMO_DISCONNECT_END_STEP_INDEX
  );
}

export const PLATFORM_RECEIVED_ONLY_NOTE =
  'RoVertito y otros consumidores de IA sólo pueden usar observaciones y avisos ya recibidos por la plataforma. Las capturas pendientes del rover durante un corte de comunicación no forman parte de este contexto hasta su entrega.';
