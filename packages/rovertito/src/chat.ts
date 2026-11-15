import { chat } from '@tanstack/ai';
import { createOpenaiChat } from '@tanstack/ai-openai';

import { resolveRoveritoConfig, type RoveritoConfig } from './config';
import type { MissionDataAccess } from './data-access';
import { getOpenAiHttpFetch } from './openai-http-fetch';
import { ROVERTITO_SYSTEM_PROMPT } from './system-prompt';
import { createRoveritoTools } from './tools';

export interface ChatTurnMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface CreateRoveritoChatStreamArgs {
  apiKey: string;
  dataAccess: MissionDataAccess;
  /** Historial previo (sin el mensaje user actual si se pasa en `userMessage`). */
  history: ChatTurnMessage[];
  userMessage: string;
  threadId: string;
  config?: Partial<RoveritoConfig>;
}

/**
 * Compone una corrida de chat con TanStack AI + adaptador OpenAI (Responses API).
 * Credenciales y herramientas permanecen en servidor.
 */
export function createRoveritoChatStream(args: CreateRoveritoChatStreamArgs) {
  const config = resolveRoveritoConfig(args.config);
  const tools = createRoveritoTools(args.dataAccess);

  const history = args.history
    .filter((message) => message.role === 'user' || message.role === 'assistant')
    .slice(-config.maxHistoryMessages)
    .map((message) => ({
      role: message.role as 'user' | 'assistant',
      content: message.content,
    }));

  const messages = [
    ...history,
    { role: 'user' as const, content: args.userMessage },
  ];

  // Modelo tipado del adaptador; el string configurado se acota al catálogo conocido.
  const adapter = createOpenaiChat(
    config.model as 'gpt-6-luna',
    args.apiKey,
    {
      fetch: getOpenAiHttpFetch(),
    },
  );

  return {
    config,
    stream: chat({
      adapter,
      systemPrompts: [ROVERTITO_SYSTEM_PROMPT],
      messages,
      threadId: args.threadId,
      tools: [...tools],
      reasoning: config.reasoningEffort === 'none' ? 'off' : config.reasoningEffort,
      modelOptions: {
        max_output_tokens: config.maxOutputTokens,
      },
    }),
  };
}
