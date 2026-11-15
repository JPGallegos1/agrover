import type { ApiErrorBody } from '@agrover/contracts';

import { withCors } from '../cors';
import { lookupEvidence, syntheticEvidenceSvg } from './catalog';

function jsonError(status: number, body: ApiErrorBody, env: Env, request: Request): Response {
  return withCors(Response.json(body, { status }), env, request);
}

/**
 * Sirve evidencia por su referencia canónica.
 * Preferencia: objeto R2 (binding opcional) → SVG curado embebido.
 * No es un portal general de uploads.
 */
export async function handleGetEvidence(
  request: Request,
  env: Env,
  evidenceId: string,
): Promise<Response> {
  const reference = lookupEvidence(evidenceId);
  if (!reference) {
    return jsonError(404, { error: 'Evidencia no encontrada', code: 'evidence_not_found' }, env, request);
  }

  const bucket = env.EVIDENCE;
  if (bucket) {
    try {
      const object = await bucket.get(reference.objectKey);
      if (object) {
        const headers = new Headers();
        object.writeHttpMetadata(headers);
        headers.set('etag', object.httpEtag);
        headers.set('cache-control', 'public, max-age=300');
        if (!headers.has('content-type')) {
          headers.set('content-type', reference.contentType);
        }
        return withCors(new Response(object.body, { headers }), env, request);
      }
    } catch {
      // Binding ausente o error de lectura: caer al recurso curado.
    }
  }

  const svg = syntheticEvidenceSvg(evidenceId);
  if (!svg) {
    return jsonError(
      404,
      { error: 'Contenido de evidencia no disponible', code: 'evidence_content_missing' },
      env,
      request,
    );
  }

  return withCors(
    new Response(svg, {
      headers: {
        'content-type': reference.contentType,
        'cache-control': 'public, max-age=300',
        'x-agrover-evidence-source': 'curated-synthetic',
      },
    }),
    env,
    request,
  );
}
