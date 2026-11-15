import type { RoveritoSseEvent } from '@agrover/contracts';

export function isRoveritoEvent(value: unknown): value is RoveritoSseEvent {
  return (
    typeof value === 'object' &&
    value !== null &&
    'type' in value &&
    (((value as { type: string }).type === 'rovertito.meta') ||
      (value as { type: string }).type === 'rovertito.status')
  );
}

/**
 * Consume un Response SSE (chunks TanStack AI + eventos propios de RoVertito).
 * Compartido por el chat del dashboard y el canal WhatsApp simulado.
 */
export async function consumeSse(
  response: Response,
  onEvent: (payload: unknown) => void,
): Promise<void> {
  if (!response.body) {
    throw new Error('La respuesta SSE no incluye cuerpo');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() ?? '';
    for (const part of parts) {
      const dataLines = part
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trimStart());
      if (dataLines.length === 0) {
        continue;
      }
      const raw = dataLines.join('\n');
      if (!raw || raw === '[DONE]') {
        continue;
      }
      try {
        onEvent(JSON.parse(raw) as unknown);
      } catch {
        // Ignorar marcos no JSON.
      }
    }
  }
}
