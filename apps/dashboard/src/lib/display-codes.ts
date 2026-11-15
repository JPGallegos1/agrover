/**
 * Códigos cortos derivados de identificadores canónicos.
 * Los UUID completos quedan en el menú técnico; la UI operativa usa estas etiquetas.
 */

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function missionDisplayCode(runId: string): string {
  const n = (stableHash(runId) % 9000) + 1000;
  return `Misión ${n}`;
}

export function noticeDisplayCode(
  noticeId: string,
  recipient: 'agronomist' | 'operations',
): string {
  const prefix = recipient === 'agronomist' ? 'AG' : 'OP';
  const n = (stableHash(noticeId) % 900) + 1;
  return `Aviso ${prefix}-${String(n).padStart(3, '0')}`;
}

export function analysisDisplayCode(analysisId: string): string {
  const n = (stableHash(analysisId) % 900) + 1;
  return `Análisis RV-${String(n).padStart(3, '0')}`;
}

export function evidenceDisplayCode(evidenceId: string): string {
  const n = (stableHash(evidenceId) % 900) + 1;
  return `Evidencia EV-${String(n).padStart(3, '0')}`;
}

export function conversationDisplayCode(conversationId: string): string {
  const n = (stableHash(conversationId) % 900) + 1;
  return `Hilo HT-${String(n).padStart(3, '0')}`;
}
