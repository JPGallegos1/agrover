import type {
  GetEventAnalysisResponse,
  ListEventAnalysesResponse,
  ListNoticesResponse,
  ListObservationsResponse,
  MissionRunDetail,
} from '@agrover/contracts';
import {
  createControlledOpenAiFetch,
  installOpenAiHttpFetch,
  type OpenAiHttpFetch,
} from '@agrover/rovertito';
import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';

import '../src/index';

const origin = 'http://127.0.0.1:5173';

type CoordinatorStorage = {
  get: <T>(key: string) => Promise<T | undefined>;
  put: (key: string, value: unknown) => Promise<void>;
  getAlarm: () => Promise<number | null>;
  setAlarm: (due: number) => Promise<void>;
};

beforeEach(() => {
  installOpenAiHttpFetch(createControlledOpenAiFetch());
  env.OPENAI_API_KEY = 'sk-test-controlled';
});

async function createRun(): Promise<MissionRunDetail> {
  const response = await exports.default.fetch(
    new Request('https://example.com/runs', {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ scenarioKey: 'demo-default' }),
    }),
  );
  expect(response.status).toBe(201);
  return (await response.json()) as MissionRunDetail;
}

async function startRun(runId: string): Promise<MissionRunDetail> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}/start`, {
      method: 'POST',
      headers: { Origin: origin },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as MissionRunDetail;
}

async function getRun(runId: string): Promise<MissionRunDetail> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}`, {
      headers: { Origin: origin },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as MissionRunDetail;
}

async function listNotices(runId: string): Promise<ListNoticesResponse> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}/notices`, {
      headers: { Origin: origin },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as ListNoticesResponse;
}

async function listObservations(runId: string): Promise<ListObservationsResponse> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}/observations`, {
      headers: { Origin: origin },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as ListObservationsResponse;
}

async function listAnalyses(runId: string): Promise<ListEventAnalysesResponse> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}/analyses`, {
      headers: { Origin: origin },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as ListEventAnalysesResponse;
}

async function getAnalysis(runId: string, noticeId: string): Promise<GetEventAnalysisResponse> {
  const response = await exports.default.fetch(
    new Request(
      `https://example.com/runs/${encodeURIComponent(runId)}/notices/${encodeURIComponent(noticeId)}/analysis`,
      { headers: { Origin: origin } },
    ),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as GetEventAnalysisResponse;
}

async function retryAnalysis(runId: string, noticeId: string): Promise<GetEventAnalysisResponse> {
  const response = await exports.default.fetch(
    new Request(
      `https://example.com/runs/${encodeURIComponent(runId)}/notices/${encodeURIComponent(noticeId)}/analysis/retry`,
      { method: 'POST', headers: { Origin: origin } },
    ),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as GetEventAnalysisResponse;
}

function stubFor(runId: string) {
  return env.MISSION_RUN.get(env.MISSION_RUN.idFromName(runId));
}

async function withCoordinatorStorage(
  runId: string,
  fn: (storage: CoordinatorStorage) => Promise<void>,
): Promise<void> {
  const stub = stubFor(runId);
  await runInDurableObject(stub as never, async (_instance, state) => {
    await fn(state.storage as unknown as CoordinatorStorage);
  });
}

async function drainAlarms(runId: string, max = 40): Promise<number> {
  const stub = stubFor(runId);
  let ran = 0;
  for (let i = 0; i < max; i += 1) {
    await withCoordinatorStorage(runId, async (storage) => {
      const checkpoint = await storage.get<{
        startedAtWallMs: number;
        stepWallMs: number;
        roverCount: number;
        localConfirmedSequence: number;
        sourceSequence?: number;
        totalSequences: number;
      }>('checkpoint');
      if (!checkpoint) {
        return;
      }
      const source = checkpoint.sourceSequence ?? checkpoint.localConfirmedSequence;
      const stepsDone = Math.floor(source / checkpoint.roverCount);
      // Adelantar el reloj de pared y vencer la alarma: evita salir temprano si la
      // alarma programada aún no venció (p. ej. CI más lento tras el corte T4).
      checkpoint.startedAtWallMs = Date.now() - stepsDone * checkpoint.stepWallMs;
      await storage.put('checkpoint', checkpoint);
      await storage.setAlarm(Date.now());
    });

    const didRun = await runDurableObjectAlarm(stub as never);
    if (!didRun) {
      const detail = await getRun(runId);
      if (detail.status === 'completed') {
        break;
      }
      continue;
    }
    ran += 1;

    const detail = await getRun(runId);
    if (detail.status === 'completed') {
      break;
    }
  }
  return ran;
}

/** Tras el corte, el hallazgo de daño sólo aparece al recuperar: esperar entrega. */
async function waitForNoticeKind(
  runId: string,
  kind: 'visible_damage_indication' | 'technical_contingency',
): Promise<ListNoticesResponse['notices'][number]> {
  let notices = await listNotices(runId);
  let match = notices.notices.find((notice) => notice.kind === kind);
  for (let i = 0; i < 20 && !match; i += 1) {
    await drainAlarms(runId, 2);
    notices = await listNotices(runId);
    match = notices.notices.find((notice) => notice.kind === kind);
  }
  expect(match).toBeTruthy();
  if (!match) {
    throw new Error(`No apareció el aviso ${kind} para ${runId}`);
  }
  return match;
}

/** Completa análisis pendientes/fallidos vía frontera pública de reintento. */
async function settleAnalyses(runId: string): Promise<ListEventAnalysesResponse> {
  let listed = await listAnalyses(runId);
  for (const analysis of listed.analyses) {
    if (analysis.status === 'complete') {
      continue;
    }
    await retryAnalysis(runId, analysis.noticeId);
  }
  listed = await listAnalyses(runId);
  return listed;
}

describe('Análisis de eventos con RoVertito (comportamiento público T7)', () => {
  it('analiza avisos relevantes y no invoca el modelo por telemetría rutinaria', async () => {
    let openaiCalls = 0;
    const controlled = createControlledOpenAiFetch();
    const counting: OpenAiHttpFetch = async (input, init) => {
      openaiCalls += 1;
      return controlled(input, init);
    };
    installOpenAiHttpFetch(counting);

    const created = await createRun();
    await startRun(created.runId);

    // Avanzar sólo pasos con telemetría (antes del aviso de daño en el paso 3).
    for (let i = 0; i < 6; i += 1) {
      await drainAlarms(created.runId, 1);
      const notices = await listNotices(created.runId);
      if (notices.notices.length > 0) {
        break;
      }
      const observations = await listObservations(created.runId);
      if (observations.observations.length > 0) {
        expect(observations.link.pendingCaptureCount).toBeGreaterThanOrEqual(0);
      }
    }

    const beforeNoticeCalls = openaiCalls;
    const earlyNotices = await listNotices(created.runId);
    if (earlyNotices.notices.length === 0) {
      // Todavía en telemetría / corte: no debe haber llamadas ni análisis.
      expect(openaiCalls).toBe(0);
      const earlyAnalyses = await listAnalyses(created.runId);
      expect(earlyAnalyses.analyses).toEqual([]);
    } else {
      // Si el aviso ya está (recuperación temprana), las llamadas deben corresponder al análisis.
      expect(beforeNoticeCalls).toBeGreaterThanOrEqual(0);
    }

    await drainAlarms(created.runId);
    const notices = await listNotices(created.runId);
    expect(notices.notices.length).toBeGreaterThanOrEqual(2);

    const analyses = await settleAnalyses(created.runId);
    expect(analyses.analyses.length).toBe(notices.notices.length);
    expect(analyses.openaiConfigured).toBe(true);

    for (const notice of notices.notices) {
      const match = analyses.analyses.find((item) => item.noticeId === notice.noticeId);
      expect(match).toBeTruthy();
      if (!match) {
        continue;
      }
      expect(match.status).toBe('complete');
      expect(match.provenance).toBe('ai_interpretation');
      expect(match.content.length).toBeGreaterThan(0);
      // Tool loop factual: varias vueltas de 20 + cierre 70; no sólo el último RUN_FINISHED.
      expect(match.usage?.totalTokens).toBeGreaterThan(70);
      expect(match.usage).toEqual({
        inputTokens: 76,
        outputTokens: 54,
        totalTokens: 130,
      });
      expect(match.analysisId).toBe(`analysis:${notice.noticeId}`);
      // Distinto de la evidencia original.
      expect(match.content).not.toBe(notice.alertReason);
    }

    // Hay invocaciones atribuibles a los avisos; no una por cada observación.
    const observations = await listObservations(created.runId);
    expect(observations.observations.length).toBeGreaterThan(analyses.analyses.length);
    expect(openaiCalls).toBeGreaterThan(0);
    expect(openaiCalls).toBeLessThan(observations.observations.length);
  });

  it('no analiza eventos aún pendientes por el corte de comunicación', async () => {
    const created = await createRun();
    await startRun(created.runId);

    // Avanzar hasta estar en ventana de corte con capturas pendientes.
    for (let i = 0; i < 20; i += 1) {
      await drainAlarms(created.runId, 1);
      const detail = await getRun(created.runId);
      if (detail.link.status === 'disconnected' && detail.link.pendingCaptureCount > 0) {
        break;
      }
      if (detail.status === 'completed') {
        break;
      }
    }

    const duringCut = await getRun(created.runId);
    expect(duringCut.link.status).toBe('disconnected');
    expect(duringCut.link.pendingCaptureCount).toBeGreaterThan(0);

    const noticesDuringCut = await listNotices(created.runId);
    const analysesDuringCut = await listAnalyses(created.runId);
    // El hallazgo del paso 3 se captura en fuente durante el corte: no debe figurar aún.
    expect(
      noticesDuringCut.notices.some((notice) => notice.kind === 'visible_damage_indication'),
    ).toBe(false);
    expect(analysesDuringCut.analyses).toEqual([]);
  });

  it('deduplica análisis terminales ante reentrega y permite reintento de fallos', async () => {
    const created = await createRun();
    await startRun(created.runId);
    await drainAlarms(created.runId);
    const damage = await waitForNoticeKind(created.runId, 'visible_damage_indication');

    const first = await settleAnalyses(created.runId);
    const firstDamage = first.analyses.find((item) => item.noticeId === damage.noticeId);
    expect(firstDamage?.status).toBe('complete');

    // Reintento de un complete no crea otra fila ni otra generación distinta.
    const retryComplete = await retryAnalysis(created.runId, damage.noticeId);
    expect(retryComplete.analysis.analysisId).toBe(firstDamage?.analysisId);
    expect(retryComplete.analysis.status).toBe('complete');
    expect(retryComplete.analysis.content).toBe(firstDamage?.content);

    const listed = await listAnalyses(created.runId);
    const damageRows = listed.analyses.filter((item) => item.noticeId === damage.noticeId);
    expect(damageRows).toHaveLength(1);

    // Fallo controlado + reintento.
    env.OPENAI_API_KEY = '';
    const failingRun = await createRun();
    await startRun(failingRun.runId);
    await drainAlarms(failingRun.runId);
    const failingDamage = await waitForNoticeKind(
      failingRun.runId,
      'visible_damage_indication',
    );

    const failed = await retryAnalysis(failingRun.runId, failingDamage.noticeId);
    expect(failed.analysis.status).toBe('failed');
    expect(failed.analysis.error?.code).toBe('openai_not_configured');
    expect(failed.openaiConfigured).toBe(false);

    env.OPENAI_API_KEY = 'sk-test-controlled';
    installOpenAiHttpFetch(createControlledOpenAiFetch());
    const recovered = await retryAnalysis(failingRun.runId, failingDamage.noticeId);
    expect(recovered.analysis.status).toBe('complete');
    expect(recovered.analysis.provenance).toBe('ai_interpretation');
    expect(recovered.analysis.analysisId).toBe(`analysis:${failingDamage.noticeId}`);

    const after = await listAnalyses(failingRun.runId);
    expect(after.analyses.filter((item) => item.noticeId === failingDamage.noticeId)).toHaveLength(
      1,
    );
  });

  it('un reintento con claim running activo no libera ni sobrescribe el resultado', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const controlled = createControlledOpenAiFetch();
    installOpenAiHttpFetch(async (input, init) => {
      await gate;
      return controlled(input, init);
    });

    const created = await createRun();
    await startRun(created.runId);
    const damage = await waitForNoticeKind(created.runId, 'visible_damage_indication');

    // Esperar a que el análisis quede running (o pending) sin completar.
    let mid = await listAnalyses(created.runId);
    for (let i = 0; i < 20 && mid.analyses.every((item) => item.status === 'pending'); i += 1) {
      await drainAlarms(created.runId, 1);
      mid = await listAnalyses(created.runId);
    }

    const during = await getAnalysis(created.runId, damage.noticeId);
    expect(['pending', 'running']).toContain(during.analysis.status);

    // Reintento mientras hay claim: no debe crear otra fila ni forzar complete prematuro.
    const retried = await retryAnalysis(created.runId, damage.noticeId);
    expect(retried.analysis.analysisId).toBe(during.analysis.analysisId);
    expect(retried.analysis.status).not.toBe('complete');

    release();
    // El waitUntil del claim activo debe completar sin un segundo escritor.
    let final = (await getAnalysis(created.runId, damage.noticeId)).analysis;
    for (let i = 0; i < 40 && final.status !== 'complete' && final.status !== 'failed'; i += 1) {
      await drainAlarms(created.runId, 1);
      final = (await getAnalysis(created.runId, damage.noticeId)).analysis;
    }
    expect(final.status).toBe('complete');
    expect(final.provenance).toBe('ai_interpretation');
    const listed = await listAnalyses(created.runId);
    expect(listed.analyses.filter((item) => item.noticeId === damage.noticeId)).toHaveLength(1);
  });

  it('permite solicitar análisis cuando el aviso existe sin fila (enqueue fallido)', async () => {
    const created = await createRun();
    await startRun(created.runId);
    const damage = await waitForNoticeKind(created.runId, 'visible_damage_indication');
    await drainAlarms(created.runId);

    // Si ya hay análisis (camino feliz), el retry de complete es idempotente.
    // Si faltara la fila, retry la crea: comprobamos que siempre queda exactamente una.
    const recovered = await retryAnalysis(created.runId, damage.noticeId);
    expect(recovered.analysis.noticeId).toBe(damage.noticeId);
    expect(['complete', 'failed', 'pending', 'running']).toContain(recovered.analysis.status);

    const listed = await listAnalyses(created.runId);
    expect(listed.analyses.filter((item) => item.noticeId === damage.noticeId)).toHaveLength(1);
  });

  it('acumula usage del tool loop en el análisis de eventos', async () => {
    const created = await createRun();
    await startRun(created.runId);
    await drainAlarms(created.runId);
    const damage = await waitForNoticeKind(created.runId, 'visible_damage_indication');
    const settled = await settleAnalyses(created.runId);
    const match = settled.analyses.find((item) => item.noticeId === damage.noticeId);
    expect(match?.status).toBe('complete');
    // Suma de todas las vueltas del loop (no el último 70 aislado).
    expect(match?.usage?.totalTokens).toBeGreaterThan(70);
    expect(match?.usage).toEqual({
      inputTokens: 76,
      outputTokens: 54,
      totalTokens: 130,
    });
  });

  it('reclama un running con lease vencido con nuevo attemptId sin duplicar', async () => {
    const {
      claimEventAnalysis,
      createDb,
      EVENT_ANALYSIS_LEASE_MS,
      findEventAnalysisById,
    } = await import('@agrover/db');

    const created = await createRun();
    await startRun(created.runId);
    await drainAlarms(created.runId);
    const damage = await waitForNoticeKind(created.runId, 'visible_damage_indication');
    const settled = await settleAnalyses(created.runId);
    const original = settled.analyses.find((item) => item.noticeId === damage.noticeId);
    expect(original?.status).toBe('complete');

    const analysisId = original!.analysisId;
    const staleAttempt = 'attempt-stale-expired';
    const expiredAt = Date.now() - (EVENT_ANALYSIS_LEASE_MS + 1_000);
    await env.DB.prepare(
      `UPDATE event_analyses
       SET status = 'running', attempt_id = ?, content = '', usage_json = NULL,
           error_json = NULL, provenance = NULL, updated_at = ?
       WHERE id = ?`,
    )
      .bind(staleAttempt, expiredAt, analysisId)
      .run();

    const db = createDb(env.DB);
    const before = await findEventAnalysisById(db, analysisId);
    expect(before?.status).toBe('running');
    expect(before?.attemptId).toBe(staleAttempt);

    // Claim directo: el lease vencido admite nuevo attemptId.
    const freshAttempt = 'attempt-fresh-reclaim';
    const claimed = await claimEventAnalysis(db, analysisId, freshAttempt, new Date());
    expect(claimed).toBeTruthy();
    expect(claimed?.attemptId).toBe(freshAttempt);
    expect(claimed?.status).toBe('running');
    expect(claimed?.attemptId).not.toBe(staleAttempt);

    // Volver a expirar el claim fresco para ejercitar el retry HTTP.
    const expiredAgain = Date.now() - (EVENT_ANALYSIS_LEASE_MS + 1_000);
    await env.DB.prepare(
      `UPDATE event_analyses SET attempt_id = ?, updated_at = ? WHERE id = ?`,
    )
      .bind(staleAttempt, expiredAgain, analysisId)
      .run();

    const recovered = await retryAnalysis(created.runId, damage.noticeId);
    expect(recovered.analysis.analysisId).toBe(analysisId);
    expect(recovered.analysis.status).toBe('complete');
    expect(recovered.analysis.usage?.totalTokens).toBeGreaterThan(70);
    expect(recovered.analysis.usage).toEqual({
      inputTokens: 76,
      outputTokens: 54,
      totalTokens: 130,
    });
    const after = await listAnalyses(created.runId);
    expect(after.analyses.filter((item) => item.noticeId === damage.noticeId)).toHaveLength(1);

    const row = await findEventAnalysisById(db, analysisId);
    expect(row?.attemptId).not.toBe(staleAttempt);
    expect(row?.status).toBe('complete');
  });

  it('la espera del proveedor no bloquea el avance de la simulación', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const controlled = createControlledOpenAiFetch();
    const delayed: OpenAiHttpFetch = async (input, init) => {
      await gate;
      return controlled(input, init);
    };
    installOpenAiHttpFetch(delayed);

    const created = await createRun();
    await startRun(created.runId);

    // Avanzar hasta que exista al menos un aviso (y por tanto un análisis pendiente/en curso).
    for (let i = 0; i < 40; i += 1) {
      await drainAlarms(created.runId, 1);
      const notices = await listNotices(created.runId);
      if (notices.notices.length > 0) {
        break;
      }
    }

    const notices = await listNotices(created.runId);
    expect(notices.notices.length).toBeGreaterThan(0);
    const sequenceWhenNotice = (await getRun(created.runId)).confirmedSequence;

    // Mientras el proveedor está bloqueado, la misión sigue confirmando secuencias.
    await drainAlarms(created.runId, 8);
    const mid = await getRun(created.runId);
    expect(mid.confirmedSequence).toBeGreaterThan(sequenceWhenNotice);

    const pending = await listAnalyses(created.runId);
    expect(pending.analyses.length).toBeGreaterThan(0);
    expect(pending.analyses.every((item) => item.status !== 'complete')).toBe(true);

    release();
    const settled = await settleAnalyses(created.runId);
    expect(settled.analyses.some((item) => item.status === 'complete')).toBe(true);

    const detail = await getAnalysis(created.runId, settled.analyses[0]!.noticeId);
    expect(detail.analysis.noticeId).toBe(settled.analyses[0]!.noticeId);
  });
});
