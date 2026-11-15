import type { ConversationChannel } from '@agrover/contracts';

export type StreamSessionIdentity = {
  runId: string;
  channel: ConversationChannel;
};

export function sameStreamIdentity(
  a: StreamSessionIdentity,
  b: StreamSessionIdentity,
): boolean {
  return a.runId === b.runId && a.channel === b.channel;
}

/**
 * Sesión de streaming ligada a una identidad (run + canal).
 * Al cambiar de ejecución/canal se aborta el stream activo y los callbacks
 * ligados a la sesión previa quedan obsoletos.
 */
export function createStreamSession(initial: StreamSessionIdentity) {
  let active = { ...initial };
  let controller: AbortController | null = null;

  return {
    getIdentity(): StreamSessionIdentity {
      return { ...active };
    },
    setIdentity(next: StreamSessionIdentity): void {
      if (sameStreamIdentity(active, next)) {
        return;
      }
      controller?.abort();
      controller = null;
      active = { ...next };
    },
    /**
     * Aborta cualquier stream previo y abre uno nuevo ligado a `bound`.
     * Devuelve null si la identidad activa ya no coincide (sesión stale).
     */
    begin(bound: StreamSessionIdentity): AbortController | null {
      if (!sameStreamIdentity(active, bound)) {
        return null;
      }
      controller?.abort();
      const next = new AbortController();
      controller = next;
      return next;
    },
    isStale(bound: StreamSessionIdentity, signal?: AbortSignal): boolean {
      return Boolean(signal?.aborted) || !sameStreamIdentity(active, bound);
    },
    abort(): void {
      controller?.abort();
      controller = null;
    },
  };
}

export type StreamSession = ReturnType<typeof createStreamSession>;
