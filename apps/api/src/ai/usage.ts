import type { AiTokenUsage } from '@agrover/contracts';

function readNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * Suma usos de varias vueltas del tool loop (p. ej. 20 + 70 → 90).
 * No sobrescribe el acumulado con el último RUN_FINISHED.
 */
export function accumulateTokenUsage(
  current: AiTokenUsage | null,
  next: AiTokenUsage | null,
): AiTokenUsage | null {
  if (!next) {
    return current;
  }
  if (!current) {
    return next;
  }
  const inputTokens = (current.inputTokens ?? 0) + (next.inputTokens ?? 0);
  const outputTokens = (current.outputTokens ?? 0) + (next.outputTokens ?? 0);
  const totalTokens =
    (current.totalTokens ?? 0) + (next.totalTokens ?? 0) || inputTokens + outputTokens;
  return { inputTokens, outputTokens, totalTokens };
}

/**
 * Normaliza el usage de TanStack/OpenAI (formas variables) a nuestro contrato.
 */
export function normalizeTokenUsage(usage: unknown): AiTokenUsage | null {
  if (usage == null) {
    return null;
  }

  if (Array.isArray(usage)) {
    let inputTokens = 0;
    let outputTokens = 0;
    let totalTokens = 0;
    let saw = false;
    for (const item of usage) {
      const normalized = normalizeTokenUsage(item);
      if (!normalized) {
        continue;
      }
      saw = true;
      inputTokens += normalized.inputTokens ?? 0;
      outputTokens += normalized.outputTokens ?? 0;
      totalTokens += normalized.totalTokens ?? 0;
    }
    return saw
      ? {
          inputTokens,
          outputTokens,
          totalTokens: totalTokens || inputTokens + outputTokens,
        }
      : null;
  }

  if (typeof usage !== 'object') {
    return null;
  }

  const record = usage as Record<string, unknown>;
  const inputTokens =
    readNumber(record.inputTokens) ??
    readNumber(record.input_tokens) ??
    readNumber(record.promptTokens) ??
    readNumber(record.prompt_tokens);
  const outputTokens =
    readNumber(record.outputTokens) ??
    readNumber(record.output_tokens) ??
    readNumber(record.completionTokens) ??
    readNumber(record.completion_tokens);
  const totalTokens =
    readNumber(record.totalTokens) ??
    readNumber(record.total_tokens) ??
    (inputTokens != null || outputTokens != null
      ? (inputTokens ?? 0) + (outputTokens ?? 0)
      : null);

  if (inputTokens == null && outputTokens == null && totalTokens == null) {
    return null;
  }

  return { inputTokens, outputTokens, totalTokens };
}
