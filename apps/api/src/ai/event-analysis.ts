import type {
  AiTokenUsage,
  EventAnalysis,
  GetEventAnalysisResponse,
  ListEventAnalysesResponse,
  MissionNotice,
} from '@agrover/contracts';
import {
  claimEventAnalysis,
  createDb,
  findEventAnalysisById,
  findEventAnalysisByNotice,
  findFindingById,
  findMissionRunById,
  insertEventAnalysisIfAbsent,
  listEventAnalysesByRun,
  requeueEventAnalysis,
  updateEventAnalysis,
} from '@agrover/db';
import {
  createRoveritoChatStream,
  DEFAULT_ROVERTITO_MODEL,
  resolveRoveritoConfig,
} from '@agrover/rovertito';

import { getAttachedPowerContext } from '../power/service';
import { RunServiceError } from '../runs/service';
import { createMissionDataAccess } from './data-access';
import { isOpenAiConfigured } from './service';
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

function readChunkType(chunk: unknown): string | null {
  if (typeof chunk !== 'object' || chunk === null) {
    return null;
  }
  const type = (chunk as { type?: unknown }).type;
  return typeof type === 'string' ? type : null;
}

function readChunkDelta(chunk: unknown): string {
  if (typeof chunk !== 'object' || chunk === null) {
    return '';
  }
  const delta = (chunk as { delta?: unknown }).delta;
  return typeof delta === 'string' ? delta : '';
}

function readChunkUsage(chunk: unknown): AiTokenUsage | null {
  if (typeof chunk !== 'object' || chunk === null) {
    return null;
  }
  return normalizeTokenUsage((chunk as { usage?: unknown }).usage);
}

function readChunkError(chunk: unknown): { code: string; message: string } {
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
 * Ejecuta (o reanuda) la generación del análisis. No debe invocarse dentro de la
 * sección crítica de avance del simulador: usar waitUntil / retry HTTP.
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

  const claimed = await claimEventAnalysis(db, analysisId, new Date());
  if (!claimed) {
    const latest = await findEventAnalysisById(db, analysisId);
    if (latest) {
      return rowToEventAnalysis(latest);
    }
    throw new RunServiceError('Análisis no encontrado', 404, 'analysis_not_found');
  }

  if (!isOpenAiConfigured(env)) {
    const failedAt = new Date();
    const updated = await updateEventAnalysis(db, analysisId, {
      status: 'failed',
      content: '',
      provenance: null,
      model: modelFromEnv(env),
      usageJson: null,
      errorJson: JSON.stringify({
        code: 'openai_not_configured',
        message:
          'OPENAI_API_KEY no está configurada en el Worker. El análisis automático queda fallido; la misión y el tablero siguen disponibles. Configurá el secret para reintentar.',
      }),
      updatedAt: failedAt,
    });
    return rowToEventAnalysis(updated ?? claimed);
  }

  const noticeRow = await findFindingById(db, claimed.runId, claimed.noticeId);
  if (!noticeRow) {
    const failedAt = new Date();
    const updated = await updateEventAnalysis(db, analysisId, {
      status: 'failed',
      errorJson: JSON.stringify({
        code: 'notice_not_found',
        message: 'El aviso asociado ya no está disponible para análisis',
      }),
      updatedAt: failedAt,
    });
    return rowToEventAnalysis(updated ?? claimed);
  }

  let notice: MissionNotice;
  try {
    notice = JSON.parse(noticeRow.payloadJson) as MissionNotice;
  } catch {
    const failedAt = new Date();
    const updated = await updateEventAnalysis(db, analysisId, {
      status: 'failed',
      errorJson: JSON.stringify({
        code: 'notice_payload_invalid',
        message: 'No se pudo leer el aviso asociado',
      }),
      updatedAt: failedAt,
    });
    return rowToEventAnalysis(updated ?? claimed);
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
      threadId: analysisId,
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

  const finishedAt = new Date();
  const updated = await updateEventAnalysis(db, analysisId, {
    status: terminalStatus,
    content: assembled,
    provenance: terminalStatus === 'complete' ? 'ai_interpretation' : null,
    model,
    usageJson: lastUsage ? JSON.stringify(lastUsage) : null,
    errorJson: terminalError ? JSON.stringify(terminalError) : null,
    updatedAt: finishedAt,
  });

  if (lastUsage) {
    console.info(
      JSON.stringify({
        type: 'rovertito.event_analysis.usage',
        runId: claimed.runId,
        noticeId: claimed.noticeId,
        analysisId,
        model,
        usage: lastUsage,
        status: terminalStatus,
      }),
    );
  }

  return rowToEventAnalysis(updated ?? claimed);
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
 * Reintenta un análisis failed/pending/running. Un complete se recupera sin nueva invocación.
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

  await requeueEventAnalysis(db, row.id, new Date());
  const processed = await processEventAnalysis(env, row.id);
  return {
    analysis: processed,
    openaiConfigured: isOpenAiConfigured(env),
  };
}
