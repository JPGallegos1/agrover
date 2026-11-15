import { toolDefinition } from '@tanstack/ai';
import { z } from 'zod';

import type { MissionDataAccess } from './data-access';

/**
 * Herramientas de servidor delimitadas a la frontera available-context.
 * No exponen capturas pendientes ni inventan valores.
 */
export function createRoveritoTools(dataAccess: MissionDataAccess) {
  const getAvailableContext = toolDefinition({
    name: 'get_available_context',
    description:
      'Devuelve el contexto disponible de la ejecución: estado canónico (runStatus), enlace, secuencias confirmadas, ids de observaciones/avisos recibidos y contexto POWER si está adjunto. Sólo lo recibido por la plataforma. No inferir el estado de la misión desde el enlace del rover.',
    inputSchema: z.object({}),
    outputSchema: z.object({
      runId: z.string(),
      availability: z.literal('platform_received_only'),
      runStatus: z.enum(['pending', 'running', 'paused', 'completed', 'failed']),
      linkStatus: z.string(),
      pendingCaptureCount: z.number(),
      confirmedSequence: z.number(),
      totalSequences: z.number().nullable(),
      observationIds: z.array(z.string()),
      noticeIds: z.array(z.string()),
      powerStatus: z.string().nullable(),
      powerProvenance: z.string().nullable(),
      note: z.string(),
    }),
  }).server(async () => {
    const context = await dataAccess.getAvailableContext();
    return {
      runId: context.runId,
      availability: context.availability,
      runStatus: context.runStatus,
      linkStatus: context.link.status,
      pendingCaptureCount: context.link.pendingCaptureCount,
      confirmedSequence: context.confirmedSequence,
      totalSequences: context.totalSequences,
      observationIds: context.observationIds,
      noticeIds: context.noticeIds,
      powerStatus: context.power?.status ?? null,
      powerProvenance: context.power?.provenance ?? null,
      note: context.note,
    };
  });

  const getObservation = toolDefinition({
    name: 'get_observation',
    description:
      'Obtiene una observación recibida por su observationId. Falla si el id no está en el contexto disponible (p. ej. captura pendiente durante un corte).',
    inputSchema: z.object({
      observationId: z.string().meta({ description: 'Identificador canónico de la observación' }),
    }),
    outputSchema: z.object({
      found: z.boolean(),
      reason: z.string().nullable(),
      observation: z.unknown().nullable(),
    }),
  }).server(async ({ observationId }) => {
    const context = await dataAccess.getAvailableContext();
    if (!context.observationIds.includes(observationId)) {
      return {
        found: false,
        reason:
          'La observación no forma parte del contexto disponible (no recibida por la plataforma o id ajeno a esta ejecución).',
        observation: null,
      };
    }
    const observation = await dataAccess.getObservation(observationId);
    if (!observation) {
      return {
        found: false,
        reason: 'Observación no encontrada en los registros canónicos.',
        observation: null,
      };
    }
    return { found: true, reason: null, observation };
  });

  const getNotice = toolDefinition({
    name: 'get_notice',
    description:
      'Obtiene un aviso (hallazgo agronómico o contingencia técnica) por noticeId, sólo si está en el contexto disponible.',
    inputSchema: z.object({
      noticeId: z.string().meta({ description: 'Identificador canónico del aviso' }),
    }),
    outputSchema: z.object({
      found: z.boolean(),
      reason: z.string().nullable(),
      notice: z.unknown().nullable(),
    }),
  }).server(async ({ noticeId }) => {
    const context = await dataAccess.getAvailableContext();
    if (!context.noticeIds.includes(noticeId)) {
      return {
        found: false,
        reason: 'El aviso no forma parte del contexto disponible de esta ejecución.',
        notice: null,
      };
    }
    const notice = await dataAccess.getNotice(noticeId);
    if (!notice) {
      return {
        found: false,
        reason: 'Aviso no encontrado en los registros canónicos.',
        notice: null,
      };
    }
    return { found: true, reason: null, notice };
  });

  const getPowerContext = toolDefinition({
    name: 'get_power_context',
    description:
      'Devuelve el contexto meteorológico regional NASA POWER de la ejecución, con procedencia externa. No es medición del rover.',
    inputSchema: z.object({}),
    outputSchema: z.object({
      available: z.boolean(),
      power: z.unknown().nullable(),
      note: z.string(),
    }),
  }).server(async () => {
    const power = await dataAccess.getPowerContext();
    if (!power) {
      return {
        available: false,
        power: null,
        note: 'No hay contexto POWER adjunto o disponible para esta ejecución.',
      };
    }
    return {
      available: true,
      power,
      note: power.presentationNote,
    };
  });

  return [getAvailableContext, getObservation, getNotice, getPowerContext] as const;
}

export type RoveritoTools = ReturnType<typeof createRoveritoTools>;
