import { describe, expect, it } from 'vitest';

import { consumeSse } from './sse';

function sseResponse(chunks: string[], signal?: AbortSignal): Response {
  const encoder = new TextEncoder();
  let index = 0;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (signal?.aborted) {
        controller.close();
        return;
      }
      if (index >= chunks.length) {
        controller.close();
        return;
      }
      const chunk = chunks[index++]!;
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (signal?.aborted) {
        controller.close();
        return;
      }
      controller.enqueue(encoder.encode(chunk));
    },
  });
  return new Response(stream, {
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

describe('consumeSse', () => {
  it('entrega eventos JSON data:', async () => {
    const events: unknown[] = [];
    await consumeSse(
      sseResponse([
        'data: {"type":"TEXT_MESSAGE_CONTENT","delta":"hola"}\n\n',
        'data: {"type":"RUN_FINISHED"}\n\n',
      ]),
      (payload) => {
        events.push(payload);
      },
    );
    expect(events).toHaveLength(2);
    expect(events[0]).toEqual({ type: 'TEXT_MESSAGE_CONTENT', delta: 'hola' });
  });

  it('deja de leer al abortar la señal', async () => {
    const controller = new AbortController();
    const events: unknown[] = [];
    const response = sseResponse(
      [
        'data: {"type":"TEXT_MESSAGE_CONTENT","delta":"a"}\n\n',
        'data: {"type":"TEXT_MESSAGE_CONTENT","delta":"b"}\n\n',
        'data: {"type":"TEXT_MESSAGE_CONTENT","delta":"c"}\n\n',
      ],
      controller.signal,
    );

    const done = consumeSse(
      response,
      (payload) => {
        events.push(payload);
        if (events.length === 1) {
          controller.abort();
        }
      },
      controller.signal,
    );

    await done;
    expect(events.length).toBeGreaterThanOrEqual(1);
    expect(events.length).toBeLessThan(3);
  });
});
