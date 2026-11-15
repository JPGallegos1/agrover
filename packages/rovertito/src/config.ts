/**
 * Configuración explícita de RoVertito (ADR-0007 / issue #9).
 * El modelo inicial es configurable; el valor por defecto es gpt-6-luna.
 */

export const DEFAULT_ROVERTITO_MODEL = 'gpt-6-luna' as const;

/** Esfuerzo de razonamiento inicial: bajo para acotar costo en la demo. */
export const DEFAULT_REASONING_EFFORT = 'low' as const;

/** Tope de salida por respuesta (tokens). */
export const DEFAULT_MAX_OUTPUT_TOKENS = 1_200;

/** Máximo de mensajes de historial reenviados al modelo (además del system). */
export const DEFAULT_MAX_HISTORY_MESSAGES = 24;

export type RoveritoReasoningEffort = 'none' | 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export interface RoveritoConfig {
  model: string;
  reasoningEffort: RoveritoReasoningEffort;
  maxOutputTokens: number;
  maxHistoryMessages: number;
}

export function resolveRoveritoConfig(overrides?: Partial<RoveritoConfig>): RoveritoConfig {
  return {
    model: overrides?.model?.trim() || DEFAULT_ROVERTITO_MODEL,
    reasoningEffort: overrides?.reasoningEffort ?? DEFAULT_REASONING_EFFORT,
    maxOutputTokens: overrides?.maxOutputTokens ?? DEFAULT_MAX_OUTPUT_TOKENS,
    maxHistoryMessages: overrides?.maxHistoryMessages ?? DEFAULT_MAX_HISTORY_MESSAGES,
  };
}
