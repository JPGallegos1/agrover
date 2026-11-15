import type {
  AiTokenUsage,
  EventAnalysis,
  GetEventAnalysisResponse,
  ListEventAnalysesResponse,
  MissionNotice,
} from '@agrover/contracts';
import {
  claimEventAnalysis,
  completeEventAnalysisAttempt,
  createDb,
  findEventAnalysisById,
  findEventAnalysisByNotice,
  findFindingById,
  findMissionRunById,
  insertEventAnalysisIfAbsent,
  isEventAnalysisLeaseExpired,
  listEventAnalysesByRun,
  listFindingsByRun,
  requeueEventAnalysis,
} from '@agrover/db';
import {
  createRoveritoChatStream,
  DEFAULT_ROVERTITO_MODEL,
  resolveRoveritoConfig,
} from '@agrover/rovertito';

import { getAttachedPowerContext } from '../power/service';
import { rowToMissionNotice } from '../runs/serialize';
import { RunServiceError } from '../runs/service';
import { createMissionDataAccess } from './data-access';
import { isOpenAiConfigured } from './service';
import {
  readChunkDelta,
  readChunkError,
  readChunkType,
  readChunkUsage,
} from './stream-chunks';
import { normalizeTokenUsage } from './usage';

export function analysisIdForNotice(noticeId: string): string {
  return `analysis:${noticeId}`;
}

function modelFromEnv(env: Env): string {
  const configured = env.ROVERTITO_MODEL?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_ROVERTITO_MODEL;
}

function parseErrorJson(raw: string | null): { code: string; message: string } | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return null;
    }
    const record = parsed as { code?: unknown; message?: unknown };
    return {
      code: typeof record.code === 'string' ? record.code : 'provider_error',
      message:
        typeof record.message === 'string'
          ? record.message
          : 'Error del proveedor de IA',
    };
  } catch {
    return { code: 'provider_error', message: raw };
  }
}

function parseUsageJson(raw: string | null): AiTokenUsage | null {
  if (!raw) {
    return null;
  }
  try {
    return normalizeTokenUsage(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function rowToEventAnalysis(row: {
  id: string;
  runId: string;
  noticeId: string;
  status: string;
  content: string;
  provenance: string | null;
  model: string | null;
  usageJson: string | null;
  errorJson: string | null;
  powerContextId: string | null;
  observationId: string | null;
  createdAt: Date;
  updatedAt: Date;
}): EventAnalysis {
  return {
    analysisId: row.id,
    runId: row.runId,
    noticeId: row.noticeId,
    status: row.status as EventAnalysis['status'],
    content: row.content,
    provenance: row.provenance === 'ai_interpretation' ? 'ai_interpretation' : null,
    model: row.model,
    usage: parseUsageJson(row.usageJson),
    error: parseErrorJson(row.errorJson),
    powerContextId: row.powerContextId,
    observationId: row.observationId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function buildAnalysisPrompt(notice: MissionNotice): string {
  return [
    'Analizá el aviso relevante de esta ejecución. No inventes mediciones ni diagnósticos de especie.',
    `NOTICE_ID=${notice.noticeId}`,
    `KIND=${notice.kind}`,
    `TITLE=${notice.title}`,
    'Usá get_notice con ese NOTICE_ID y get_available_context. Si hay POWER, consultalo como antecedente regional separado.',
    'Distinguí evidencia sintética del aviso de tu interpretación (ai_interpretation).',
    'Respondé en español, breve, accionable para revisión humana.',
  ].join('\n');
}

/**
 * Encola un análisis pendiente para un aviso recién disponible en la plataforma.
 * Idempotente por notice_id: reentregas no crean filas nuevas.
 */
export async function enqueueEventAnalysis(
  env: Env,
  args: {
    runId: string;
    notice: MissionNotice;
  },
): Promise<EventAnalysis> {
  const db = createDb(env.DB);
  const run = await findMissionRunById(db, args.runId);
  if (!run) {
    throw new RunServiceError('Ejecución no encontrada', 404, 'run_not_found');
  }

  const existing = await findEventAnalysisByNotice(db, args.runId, args.notice.noticeId);
  if (existing) {
    return rowToEventAnalysis(existing);
  }

  const power = await getAttachedPowerContext(env, args.runId);
  const now = new Date();
  const inserted = await insertEventAnalysisIfAbsent(db, {
    id: analysisIdForNotice(args.notice.noticeId),
    runId: args.runId,
    noticeId: args.notice.noticeId,
    status: 'pending',
    content: '',
    provenance: null,
    model: modelFromEnv(env),
    usageJson: null,
    errorJson: null,
    attemptId: null,
    powerContextId: power?.contextId ?? null,
    observationId: args.notice.observationId,
    createdAt: now,
    updatedAt: now,
  });

  if (inserted) {
    return rowToEventAnalysis(inserted);
  }

  const raced = await findEventAnalysisByNotice(db, args.runId, args.notice.noticeId);
  if (!raced) {
    throw new RunServiceError(
      'No se pudo registrar el análisis del aviso',
      500,
      'analysis_enqueue_failed',
    );
  }
  return rowToEventAnalysis(raced);
}

/**
 * Reencola avisos recibidos que aún no tienen fila de análisis (fallo transitorio de enqueue).
 */
export async function reconcileMissingEventAnalyses(
  env: Env,
  runId: string,
): Promise<EventAnalysis[]> {
  const db = createDb(env.DB);
  const findings = await listFindingsByRun(db, runId);
  if (findings.length === 0) {
    return [];
  }
  const existing = await listEventAnalysesByRun(db, runId);
  const known = new Set(existing.map((row) => row.noticeId));
  const enqueued: EventAnalysis[] = [];

  for (const finding of findings) {
    if (known.has(finding.id)) {
      continue;
    }
    try {
      const notice = rowToMissionNotice(finding);
      const analysis = await enqueueEventAnalysis(env, { runId, notice });
      enqueued.push(analysis);
    } catch (error) {
      console.error('No se pudo reconciliar el análisis del aviso', finding.id, error);
    }
  }
  return enqueued;
}

/**
 * Ejecuta (o reanuda) la generación del análisis bajo un attemptId.
 * No debe invocarse dentro de la sección crítica de avance del simulador.
 */
export async function processEventAnalysis(
  env: Env,
  analysisId: string,
): Promise<EventAnalysis> {
  const db = createDb(env.DB);
  const current = await findEventAnalysisById(db, analysisId);
  if (!current) {
    throw new RunServiceError('Análisis no encontrado', 404, 'analysis_not_found');
  }
  if (current.status === 'complete') {
    return rowToEventAnalysis(current);
  }

  const now = new Date();
  if (
    current.status === 'running' &&
    !isEventAnalysisLeaseExpired(current, now)
  ) {
    // Claim activo: no competir; devolver el estado en curso.
    return rowToEventAnalysis(current);
  }

  const attemptId = crypto.randomUUID();
  const claimedRow = await claimEventAnalysis(db, analysisId, attemptId, now);
  if (!claimedRow) {
    const latest = await findEventAnalysisById(db, analysisId);
    if (latest) {
      return rowToEventAnalysis(latest);
    }
    throw new RunServiceError('Análisis no encontrado', 404, 'analysis_not_found');
  }
  const claimed = claimedRow;

  async function finish(
    terminalStatus: 'complete' | 'failed',
    assembled: string,
    lastUsage: AiTokenUsage | null,
    terminalError: { code: string; message: string } | null,
    model: string,
  ): Promise<EventAnalysis> {
    const finishedAt = new Date();
    const updated = await completeEventAnalysisAttempt(db, analysisId, attemptId, {
      status: terminalStatus,
      content: assembled,
      provenance: terminalStatus === 'complete' ? 'ai_interpretation' : null,
      model,
      usageJson: lastUsage ? JSON.stringify(lastUsage) : null,
      errorJson: terminalError ? JSON.stringify(terminalError) : null,
      updatedAt: finishedAt,
    });
    if (!updated) {
      // Otro intento ganó el claim; no sobrescribir su resultado.
      const latest = await findEventAnalysisById(db, analysisId);
      return rowToEventAnalysis(latest ?? claimed);
    }
    if (lastUsage) {
      console.info(
        JSON.stringify({
          type: 'rovertito.event_analysis.usage',
          runId: claimed.runId,
          noticeId: claimed.noticeId,
          analysisId,
          attemptId,
          model,
          usage: lastUsage,
          status: terminalStatus,
        }),
      );
    }
    return rowToEventAnalysis(updated);
  }

  if (!isOpenAiConfigured(env)) {
    return finish(
      'failed',
      '',
      null,
      {
        code: 'openai_not_configured',
        message:
          'OPENAI_API_KEY no está configurada en el Worker. El análisis automático queda fallido; la misión y el tablero siguen disponibles. Configurá el secret para reintentar.',
      },
      modelFromEnv(env),
    );
  }

  const noticeRow = await findFindingById(db, claimed.runId, claimed.noticeId);
  if (!noticeRow) {
    return finish(
      'failed',
      '',
      null,
      {
        code: 'notice_not_found',
        message: 'El aviso asociado ya no está disponible para análisis',
      },
      modelFromEnv(env),
    );
  }

  let notice: MissionNotice;
  try {
    notice = JSON.parse(noticeRow.payloadJson) as MissionNotice;
  } catch {
    return finish(
      'failed',
      '',
      null,
      {
        code: 'notice_payload_invalid',
        message: 'No se pudo leer el aviso asociado',
      },
      modelFromEnv(env),
    );
  }

  const model = modelFromEnv(env);
  const dataAccess = createMissionDataAccess(env, claimed.runId);
  const config = resolveRoveritoConfig({ model });
  const prompt = buildAnalysisPrompt(notice);

  let assembled = '';
  let lastUsage: AiTokenUsage | null = null;
  let terminalStatus: 'complete' | 'failed' = 'complete';
  let terminalError: { code: string; message: string } | null = null;

  try {
    const { stream } = createRoveritoChatStream({
      apiKey: env.OPENAI_API_KEY!,
      dataAccess,
      history: [],
      userMessage: prompt,
      threadId: `${analysisId}:${attemptId}`,
      config,
    });

    for await (const chunk of stream) {
      const type = readChunkType(chunk);
      if (type === 'TEXT_MESSAGE_CONTENT') {
        assembled += readChunkDelta(chunk);
      }
      if (type === 'RUN_FINISHED') {
        const usage = readChunkUsage(chunk);
        if (usage) {
          lastUsage = usage;
        }
      }
      if (type === 'RUN_ERROR') {
        terminalStatus = 'failed';
        terminalError = readChunkError(chunk);
      }
    }
  } catch (error) {
    terminalStatus = 'failed';
    terminalError = {
      code: 'stream_error',
      message:
        error instanceof Error
          ? error.message
          : 'La generación del análisis se interrumpió por un error técnico',
    };
  }

  return finish(terminalStatus, assembled, lastUsage, terminalError, model);
}

export async function listEventAnalysesForRun(
  env: Env,
  runId: string,
): Promise<ListEventAnalysesResponse> {
  const db = createDb(env.DB);
  const run = await findMissionRunById(db, runId);
  if (!run) {
    throw new RunServiceError('Ejecución no encontrada', 404, 'run_not_found');
  }
  const rows = await listEventAnalysesByRun(db, runId);
  return {
    runId,
    openaiConfigured: isOpenAiConfigured(env),
    analyses: rows.map(rowToEventAnalysis),
  };
}

export async function getEventAnalysisForNotice(
  env: Env,
  runId: string,
  noticeId: string,
): Promise<GetEventAnalysisResponse> {
  const db = createDb(env.DB);
  const run = await findMissionRunById(db, runId);
  if (!run) {
    throw new RunServiceError('Ejecución no encontrada', 404, 'run_not_found');
  }
  const notice = await findFindingById(db, runId, noticeId);
  if (!notice) {
    throw new RunServiceError('Aviso no encontrado', 404, 'notice_not_found');
  }
  const row = await findEventAnalysisByNotice(db, runId, noticeId);
  if (!row) {
    throw new RunServiceError('Análisis no encontrado', 404, 'analysis_not_found');
  }
  return {
    analysis: rowToEventAnalysis(row),
    openaiConfigured: isOpenAiConfigured(env),
  };
}

/**
 * Recupera o reintenta según estado.
 * - complete: sin nueva invocación
 * - running con lease activo: no libera el claim; devuelve el estado
 * - pending/failed o running expirado: reencola y procesa
 * - sin fila: encola (recuperación de enqueue fallido) y procesa
 */
export async function retryEventAnalysisForNotice(
  env: Env,
  runId: string,
  noticeId: string,
): Promise<GetEventAnalysisResponse> {
  const db = createDb(env.DB);
  const run = await findMissionRunById(db, runId);
  if (!run) {
    throw new RunServiceError('Ejecución no encontrada', 404, 'run_not_found');
  }
  const notice = await findFindingById(db, runId, noticeId);
  if (!notice) {
    throw new RunServiceError('Aviso no encontrado', 404, 'notice_not_found');
  }

  let row = await findEventAnalysisByNotice(db, runId, noticeId);
  if (!row) {
    let payload: MissionNotice;
    try {
      payload = JSON.parse(notice.payloadJson) as MissionNotice;
    } catch {
      throw new RunServiceError('Aviso inválido', 500, 'notice_payload_invalid');
    }
    await enqueueEventAnalysis(env, { runId, notice: payload });
    row = await findEventAnalysisByNotice(db, runId, noticeId);
  }

  if (!row) {
    throw new RunServiceError('Análisis no encontrado', 404, 'analysis_not_found');
  }

  if (row.status === 'complete') {
    return {
      analysis: rowToEventAnalysis(row),
      openaiConfigured: isOpenAiConfigured(env),
    };
  }

  const now = new Date();
  if (row.status === 'running' && !isEventAnalysisLeaseExpired(row, now)) {
    return {
      analysis: rowToEventAnalysis(row),
      openaiConfigured: isOpenAiConfigured(env),
    };
  }

  await requeueEventAnalysis(db, row.id, now);
  const processed = await processEventAnalysis(env, row.id);
  return {
    analysis: processed,
    openaiConfigured: isOpenAiConfigured(env),
  };
}
