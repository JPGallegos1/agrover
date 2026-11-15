import type { AiTokenUsage } from '@agrover/contracts';

import { normalizeTokenUsage } from './usage';

/** Decodifica chunks del stream TanStack AI (compartido por chat y análisis de eventos). */

export function readChunkType(chunk: unknown): string | null {
  if (typeof chunk !== 'object' || chunk === null) {
    return null;
  }
  const type = (chunk as { type?: unknown }).type;
  return typeof type === 'string' ? type : null;
}

export function readChunkDelta(chunk: unknown): string {
  if (typeof chunk !== 'object' || chunk === null) {
    return '';
  }
  const delta = (chunk as { delta?: unknown }).delta;
  return typeof delta === 'string' ? delta : '';
}

export function readChunkUsage(chunk: unknown): AiTokenUsage | null {
  if (typeof chunk !== 'object' || chunk === null) {
    return null;
  }
  return normalizeTokenUsage((chunk as { usage?: unknown }).usage);
}

export function readChunkError(chunk: unknown): { code: string; message: string } {
  if (typeof chunk !== 'object' || chunk === null) {
    return { code: 'provider_error', message: 'Error desconocido del proveedor' };
  }
  const record = chunk as { error?: unknown; message?: unknown; code?: unknown };
  if (typeof record.message === 'string' && record.message.length > 0) {
    return {
      code: typeof record.code === 'string' ? record.code : 'provider_error',
      message: record.message,
    };
  }
  if (typeof record.error === 'string') {
    return { code: 'provider_error', message: record.error };
  }
  if (typeof record.error === 'object' && record.error !== null) {
    const nested = record.error as { message?: unknown; code?: unknown };
    return {
      code: typeof nested.code === 'string' ? nested.code : 'provider_error',
      message:
        typeof nested.message === 'string'
          ? nested.message
          : 'Error del proveedor de IA',
    };
  }
  return { code: 'provider_error', message: 'Error del proveedor de IA' };
}
