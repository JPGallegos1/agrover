/**
 * RoVertito — composición IA de servidor (TanStack AI + OpenAI Responses).
 * Importar sólo desde el Worker de API; no debe entrar al bundle del cliente.
 * OPENAI_API_KEY vive sólo como secret del Worker.
 */

export const ROVERTITO_PACKAGE = '@agrover/rovertito' as const;

export {
  DEFAULT_MAX_HISTORY_MESSAGES,
  DEFAULT_MAX_OUTPUT_TOKENS,
  DEFAULT_REASONING_EFFORT,
  DEFAULT_ROVERTITO_MODEL,
  resolveRoveritoConfig,
  type RoveritoConfig,
  type RoveritoReasoningEffort,
} from './config';
export { createRoveritoChatStream, type ChatTurnMessage, type CreateRoveritoChatStreamArgs } from './chat';
export {
  createControlledOpenAiFetch,
  type ControlledOpenAiFetchMode,
  type ControlledOpenAiFetchOptions,
} from './controlled-openai-fetch';
export type { MissionDataAccess } from './data-access';
export { getOpenAiHttpFetch, installOpenAiHttpFetch, type OpenAiHttpFetch } from './openai-http-fetch';
export { ROVERTITO_SYSTEM_PROMPT } from './system-prompt';
export { createRoveritoTools } from './tools';
