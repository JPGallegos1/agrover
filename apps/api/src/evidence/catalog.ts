import type { EvidenceReference } from '@agrover/contracts';

/**
 * Catálogo curado de evidencias sintéticas de la demo.
 * D1 guarda la referencia (`evidenceId` / `objectKey`); el binario se sirve por API.
 * R2 es opcional: si el binding existe y tiene el objeto, se usa; si no, el Worker
 * genera un SVG ilustrativo con la misma procedencia sintética.
 */
export const DEMO_EVIDENCE_VISIBLE_DAMAGE_ID = 'evidence:demo:visible-damage-01';
export const DEMO_EVIDENCE_VISIBLE_DAMAGE_KEY = 'demo/visible-damage-01.svg';

export function visibleDamageEvidenceReference(): EvidenceReference {
  return {
    evidenceId: DEMO_EVIDENCE_VISIBLE_DAMAGE_ID,
    objectKey: DEMO_EVIDENCE_VISIBLE_DAMAGE_KEY,
    contentType: 'image/svg+xml',
    provenance: 'synthetic',
    caption: 'Imagen ilustrativa de alteración foliar visible (demostración sintética)',
    sourceNote:
      'Procedencia sintética curada para la demo. No es una captura de campo ni acredita especie causante.',
    contentPath: `/evidence/${encodeURIComponent(DEMO_EVIDENCE_VISIBLE_DAMAGE_ID)}`,
  };
}

export function lookupEvidence(evidenceId: string): EvidenceReference | null {
  if (evidenceId === DEMO_EVIDENCE_VISIBLE_DAMAGE_ID) {
    return visibleDamageEvidenceReference();
  }
  return null;
}

/** SVG ilustrativo embebido: recurso pequeño curado (ADR-0010 permite Static Assets / Worker). */
export function syntheticEvidenceSvg(evidenceId: string): string | null {
  if (evidenceId !== DEMO_EVIDENCE_VISIBLE_DAMAGE_ID) {
    return null;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" role="img" aria-label="Indicio de daño visible sintético">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#dce8d4"/>
      <stop offset="100%" stop-color="#b7c9a8"/>
    </linearGradient>
  </defs>
  <rect width="640" height="420" fill="url(#sky)"/>
  <ellipse cx="320" cy="250" rx="170" ry="110" fill="#3f7a3a"/>
  <path d="M220 210 C260 150 360 140 420 205 C360 170 280 175 220 210 Z" fill="#5a9a4d"/>
  <ellipse cx="290" cy="230" rx="34" ry="22" fill="#8a5a2f" opacity="0.85"/>
  <ellipse cx="350" cy="255" rx="28" ry="18" fill="#7a4e28" opacity="0.8"/>
  <path d="M310 200 L318 188 L326 202" stroke="#2f4f2a" stroke-width="3" fill="none"/>
  <text x="24" y="36" fill="#1f3a22" font-family="Georgia, serif" font-size="22">Agrover · evidencia sintética</text>
  <text x="24" y="64" fill="#355239" font-family="ui-sans-serif, system-ui, sans-serif" font-size="14">Indicio de daño visible para revisión · no es diagnóstico de campo</text>
  <text x="24" y="400" fill="#4a5d4c" font-family="ui-monospace, monospace" font-size="12">${evidenceId}</text>
</svg>`;
}
