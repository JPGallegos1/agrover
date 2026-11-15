import type {
  EventAnalysis,
  MissionLinkState,
  MissionNotice,
  MissionObservation,
  MissionRunStatus,
  MissionWsClientMessage,
  MissionWsServerMessage,
  RepresentedRover,
  RoverLinkStatus,
  ScenarioContext,
} from '@agrover/contracts';
import {
  createDb,
  findMissionRunById,
  insertFindingIfAbsent,
  insertObservationIfAbsent,
  listEventAnalysesByRun,
  listFindingsByRun,
  listObservationsByRun,
  updateMissionRunLinkState,
} from '@agrover/db';
import { DurableObject } from 'cloudflare:workers';

import {
  enqueueEventAnalysis,
  processEventAnalysis,
  reconcileMissingEventAnalyses,
  rowToEventAnalysis,
} from '../ai/event-analysis';
import { buildMissionLinkStateFromRows } from '../runs/link-state';
import { rowToMissionNotice, rowToMissionObservation } from '../runs/serialize';
import { isDisconnectedStep } from '../simulation/demo-link';
import { scriptedNoticeForSequence } from '../simulation/demo-notices';
import {
  DEMO_MAX_CATCH_UP_STEPS,
  DEMO_STEP_COUNT,
  DEMO_STEP_WALL_MS,
  buildSimulationPlan,
  generateRoverSample,
  nextSequencesToPersist,
  observationIdFor,
  sequenceToStepRover,
  targetSequenceFromElapsed,
} from '../simulation/demo-timeline';

interface CoordinatorCheckpoint {
  runId: string;
  seed: string;
  stepWallMs: number;
  stepCount: number;
  roverCount: number;
  totalSequences: number;
  /** Reloj de pared al armar la primera alarma / al iniciar. */
  startedAtWallMs: number;
  /** Última secuencia recibida por la plataforma (pista local; se reconcilia con D1). */
  localConfirmedSequence: number;
  /** Última secuencia capturada en la fuente rover (avanza durante el corte). */
  sourceSequence: number;
  linkStatus: RoverLinkStatus;
}

/**
 * Durable Object por ejecución (runId).
 * Coordina el avance del simulador (alarmas), confirma en D1 y difunde por WebSocket.
 * El historial canónico permanece en D1 (ADR-0010).
 * Durante un corte de comunicación del rover, la fuente sigue capturando y la plataforma
 * sólo recibe al recuperar (ADR-0005 / T4).
 */
export class MissionRunCoordinator extends DurableObject<Env> {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      return this.acceptMissionSocket();
    }

    if (url.pathname.endsWith('/bind') && request.method === 'POST') {
      const body = (await request.json()) as { runId?: string };
      if (!body.runId) {
        return Response.json({ error: 'runId requerido' }, { status: 400 });
      }
      await this.ctx.storage.put('runId', body.runId);
      await this.ctx.storage.put('boundAt', new Date().toISOString());
      return Response.json({ ok: true, runId: body.runId });
    }

    if (url.pathname.endsWith('/start') && request.method === 'POST') {
      return this.handleStart(request);
    }

    if (url.pathname.endsWith('/ping') || url.pathname === '/') {
      const runId = (await this.ctx.storage.get<string>('runId')) ?? null;
      const checkpoint = await this.ctx.storage.get<CoordinatorCheckpoint>('checkpoint');
      return Response.json({
        ok: true,
        durableObject: 'MissionRunCoordinator',
        runId,
        hasCheckpoint: Boolean(checkpoint),
        localConfirmedSequence: checkpoint?.localConfirmedSequence ?? 0,
        sourceSequence: checkpoint?.sourceSequence ?? 0,
        linkStatus: checkpoint?.linkStatus ?? 'connected',
      });
    }

    return new Response('Not found', { status: 404 });
  }

  async alarm(): Promise<void> {
    await this.advanceSimulation('alarm');
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') {
      this.send(ws, { type: 'error', code: 'unsupported', message: 'Sólo texto JSON' });
      return;
    }
    let parsed: MissionWsClientMessage;
    try {
      parsed = JSON.parse(message) as MissionWsClientMessage;
    } catch {
      this.send(ws, { type: 'error', code: 'invalid_json', message: 'JSON inválido' });
      return;
    }
    if (parsed.type !== 'hello') {
      this.send(ws, { type: 'error', code: 'unknown_type', message: 'Tipo no soportado' });
      return;
    }
    await this.sendSnapshot(ws, parsed.afterSequence ?? 0);
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string, _wasClean: boolean): Promise<void> {
    try {
      ws.close(code, reason);
    } catch {
      // ya cerrado
    }
  }

  private async acceptMissionSocket(): Promise<Response> {
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    await this.sendSnapshot(server, 0);
    return new Response(null, { status: 101, webSocket: client });
  }

  private async handleStart(request: Request): Promise<Response> {
    const body = (await request.json()) as {
      runId?: string;
      seed?: string;
      scenario?: ScenarioContext;
      rovers?: RepresentedRover[];
      stepWallMs?: number;
      stepCount?: number;
    };

    if (!body.runId || !body.seed || !body.scenario || !body.rovers?.length) {
      return Response.json({ error: 'start incompleto' }, { status: 400 });
    }

    const plan = buildSimulationPlan(body.rovers.length);
    const stepWallMs = body.stepWallMs ?? plan.stepWallMs;
    const stepCount = body.stepCount ?? plan.stepCount;
    const totalSequences = stepCount * body.rovers.length;
    const nowWall = Date.now();

    const existing = await this.ctx.storage.get<CoordinatorCheckpoint>('checkpoint');
    if (existing && existing.runId === body.runId) {
      // Reconciliar handoff sin resetear el progreso: alinear cursor local con D1 y rearmar alarma.
      const db = createDb(this.env.DB);
      const run = await findMissionRunById(db, body.runId);
      const confirmed = run?.confirmedSequence ?? existing.localConfirmedSequence;
      existing.localConfirmedSequence = Math.max(existing.localConfirmedSequence, confirmed);
      if (run?.sourceSequence != null) {
        existing.sourceSequence = Math.max(existing.sourceSequence, run.sourceSequence);
      }
      if (run?.linkStatus === 'disconnected' || run?.linkStatus === 'connected') {
        existing.linkStatus = run.linkStatus;
      }
      await this.ctx.storage.put('checkpoint', existing);
      await this.ctx.storage.put('scenarioJson', JSON.stringify(body.scenario));
      await this.ctx.storage.put('roversJson', JSON.stringify(body.rovers));

      // ADR-0010: D1 es canónico. Un start atrasado no puede resucitar running tras completed.
      const canonicalStatus = this.canonicalRunStatus(run?.status);
      if (canonicalStatus === 'running' && (await this.ctx.storage.getAlarm()) == null) {
        await this.ctx.storage.setAlarm(nowWall);
      }
      // Rebroadcast status canónico (p. ej. completed tras handoff atrasado). El link sale de D1;
      // el cliente ignora reemplazos a igual secuencia para no borrar recepción/ubicación viva.
      const observationRows = await listObservationsByRun(db, body.runId);
      const link =
        run != null
          ? buildMissionLinkStateFromRows(run, observationRows)
          : this.fallbackLink(existing, existing.localConfirmedSequence);
      this.broadcast({
        type: 'status',
        runId: body.runId,
        status: canonicalStatus,
        confirmedSequence: existing.localConfirmedSequence,
        totalSequences: existing.totalSequences,
        link,
      });
      return Response.json({
        ok: true,
        runId: body.runId,
        totalSequences: existing.totalSequences,
        stepWallMs: existing.stepWallMs,
        resumed: true,
        status: canonicalStatus,
      });
    }

    const db = createDb(this.env.DB);
    const run = await findMissionRunById(db, body.runId);
    const confirmedSequence = run?.confirmedSequence ?? 0;
    const stepsDone = Math.floor(confirmedSequence / body.rovers.length);
    const canonicalStatus = this.canonicalRunStatus(run?.status);

    const checkpoint: CoordinatorCheckpoint = {
      runId: body.runId,
      seed: body.seed,
      stepWallMs,
      stepCount,
      roverCount: body.rovers.length,
      totalSequences,
      // Conserva el ritmo de pared respecto del cursor ya confirmado en D1.
      startedAtWallMs: nowWall - stepsDone * stepWallMs,
      localConfirmedSequence: confirmedSequence,
      sourceSequence: Math.max(confirmedSequence, run?.sourceSequence ?? 0),
      linkStatus: run?.linkStatus === 'disconnected' ? 'disconnected' : 'connected',
    };

    await this.ctx.storage.put('runId', body.runId);
    await this.ctx.storage.put('checkpoint', checkpoint);
    await this.ctx.storage.put('scenarioJson', JSON.stringify(body.scenario));
    await this.ctx.storage.put('roversJson', JSON.stringify(body.rovers));

    // Sólo rearma si D1 sigue en running (un handoff tardío puede llegar tras completed).
    if (canonicalStatus === 'running') {
      await this.ctx.storage.setAlarm(nowWall);
    }

    // Primer arranque: status canónico + link desde D1 (si hay historial).
    const observationRows = await listObservationsByRun(db, body.runId);
    const link =
      run != null
        ? buildMissionLinkStateFromRows(run, observationRows)
        : this.fallbackLink(checkpoint, confirmedSequence);
    this.broadcast({
      type: 'status',
      runId: body.runId,
      status: canonicalStatus,
      confirmedSequence,
      totalSequences,
      link,
    });

    return Response.json({
      ok: true,
      runId: body.runId,
      totalSequences,
      stepWallMs,
      resumed: false,
      status: canonicalStatus,
    });
  }

  private canonicalRunStatus(status: string | null | undefined): MissionRunStatus {
    if (
      status === 'pending' ||
      status === 'running' ||
      status === 'paused' ||
      status === 'completed' ||
      status === 'failed'
    ) {
      return status;
    }
    return 'pending';
  }

  /**
   * Avanza la simulación de forma idempotente.
   * - La fuente rover avanza con el reloj de pared (misión predefinida continúa).
   * - Durante el corte no se confirma en D1; al recuperar se entregan pendientes.
   * - Persiste antes de publicar; tolera alarmas repetidas sin duplicar.
   */
  private async advanceSimulation(_reason: 'alarm' | 'manual'): Promise<void> {
    const checkpoint = await this.ctx.storage.get<CoordinatorCheckpoint>('checkpoint');
    if (!checkpoint) {
      return;
    }

    const db = createDb(this.env.DB);
    const run = await findMissionRunById(db, checkpoint.runId);
    if (!run) {
      await this.ctx.storage.deleteAlarm();
      return;
    }

    if (run.status !== 'running') {
      await this.ctx.storage.deleteAlarm();
      return;
    }

    const scenarioJson =
      (await this.ctx.storage.get<string>('scenarioJson')) ?? run.scenarioJson;
    const roversJson = (await this.ctx.storage.get<string>('roversJson')) ?? run.roversJson;
    const scenario = JSON.parse(scenarioJson) as ScenarioContext;
    const rovers = JSON.parse(roversJson) as RepresentedRover[];
    const seed = checkpoint.seed || run.seed || checkpoint.runId;
    const roverCount = checkpoint.roverCount || rovers.length;
    const stepCount = checkpoint.stepCount || DEMO_STEP_COUNT;

    const confirmedFromD1 = run.confirmedSequence ?? 0;
    let confirmedSequence = Math.max(confirmedFromD1, checkpoint.localConfirmedSequence);
    let sourceSequence = Math.max(
      checkpoint.sourceSequence ?? 0,
      run.sourceSequence ?? 0,
      confirmedSequence,
    );
    let linkStatus: RoverLinkStatus =
      checkpoint.linkStatus === 'disconnected' || run.linkStatus === 'disconnected'
        ? 'disconnected'
        : 'connected';

    const elapsedWallMs = Date.now() - checkpoint.startedAtWallMs;
    const targetSequence = targetSequenceFromElapsed({
      elapsedWallMs,
      stepWallMs: checkpoint.stepWallMs || DEMO_STEP_WALL_MS,
      roverCount,
      totalSequences: checkpoint.totalSequences,
    });

    const sequences = nextSequencesToPersist({
      confirmedSequence: sourceSequence,
      targetSequence,
      roverCount,
      maxCatchUpSteps: DEMO_MAX_CATCH_UP_STEPS,
    });

    const newlyPersisted: MissionObservation[] = [];
    const newlyPersistedNotices: MissionNotice[] = [];
    let linkChanged = false;
    let lastReceivedAt: Date | undefined;
    const sourceSequenceBefore = sourceSequence;

    const persistSequence = async (
      sequence: number,
      receivedAt: Date,
      delayedDelivery: boolean,
    ): Promise<void> => {
      const sample = generateRoverSample({
        seed,
        sequence,
        scenario,
        rovers,
        stepCount,
      });
      const payload = { ...sample, delayedDelivery };
      const capturedAt = new Date(payload.simulatedAt);
      const observationId = observationIdFor(checkpoint.runId, sequence);

      const inserted = await insertObservationIfAbsent(db, {
        id: observationId,
        runId: checkpoint.runId,
        sequence,
        capturedAt,
        receivedAt,
        payloadJson: JSON.stringify(payload),
      });

      if (inserted) {
        newlyPersisted.push(rowToMissionObservation(inserted));
        lastReceivedAt = receivedAt;
      }

      confirmedSequence = Math.max(confirmedSequence, sequence);

      // Asociación desde un paso anterior del mismo rover: otro momento/punto, sin simultaneidad.
      const priorSequence = sequence - rovers.length;
      const priorAssociation =
        priorSequence >= 1
          ? {
              observationId: observationIdFor(checkpoint.runId, priorSequence),
              payload: generateRoverSample({
                seed,
                sequence: priorSequence,
                scenario,
                rovers,
                stepCount: checkpoint.stepCount || DEMO_STEP_COUNT,
              }),
            }
          : null;

      const scripted = scriptedNoticeForSequence({
        runId: checkpoint.runId,
        sequence,
        observationId,
        payload,
        scenario,
        rovers,
        createdAtIso: receivedAt.toISOString(),
        priorAssociation,
      });
      if (scripted) {
        const noticeRow = await insertFindingIfAbsent(db, {
          id: scripted.noticeId,
          runId: checkpoint.runId,
          observationId,
          kind: scripted.kind,
          createdAt: receivedAt,
          payloadJson: JSON.stringify(scripted),
        });
        if (noticeRow) {
          newlyPersistedNotices.push(rowToMissionNotice(noticeRow));
        }
      }
    };

    /** Entrega capturas pendientes (confirmed+1 … upTo) marcadas como entrega tardía. */
    const flushPendingUpTo = async (upTo: number, receivedAt: Date): Promise<void> => {
      for (let sequence = confirmedSequence + 1; sequence <= upTo; sequence += 1) {
        await persistSequence(sequence, receivedAt, true);
      }
    };

    for (const sequence of sequences) {
      const { stepIndex } = sequenceToStepRover(sequence, roverCount);
      const disconnected = isDisconnectedStep(stepIndex);

      if (disconnected) {
        if (linkStatus !== 'disconnected') {
          linkStatus = 'disconnected';
          linkChanged = true;
        }
        sourceSequence = Math.max(sourceSequence, sequence);
        continue;
      }

      // Paso conectado: primero entregar pendientes del corte, luego esta secuencia.
      if (linkStatus === 'disconnected' || confirmedSequence < sourceSequence) {
        const receivedAt = new Date();
        await flushPendingUpTo(sourceSequence, receivedAt);
        if (linkStatus !== 'connected') {
          linkStatus = 'connected';
          linkChanged = true;
        }
      }

      const receivedAt = new Date();
      await persistSequence(sequence, receivedAt, false);
      sourceSequence = Math.max(sourceSequence, sequence);
      if (linkStatus !== 'connected') {
        linkStatus = 'connected';
        linkChanged = true;
      }
    }

    // Si el target quedó dentro del corte y no hubo paso conectado, igual avanzó la fuente.
    if (sequences.length === 0 && targetSequence > sourceSequence) {
      // nada: nextSequences vacío por catch-up; se reprogramará
    }

    const completed = confirmedSequence >= checkpoint.totalSequences;
    const nextStatus: MissionRunStatus = completed ? 'completed' : 'running';

    const shouldWriteLink =
      linkChanged ||
      sourceSequence !== (run.sourceSequence ?? 0) ||
      confirmedSequence !== confirmedFromD1 ||
      completed ||
      lastReceivedAt != null;

    if (shouldWriteLink) {
      await updateMissionRunLinkState(db, checkpoint.runId, {
        linkStatus,
        sourceSequence,
        confirmedSequence,
        lastReceivedAt,
        status: nextStatus,
        updatedAt: new Date(),
      });
    }

    checkpoint.localConfirmedSequence = confirmedSequence;
    checkpoint.sourceSequence = sourceSequence;
    checkpoint.linkStatus = linkStatus;
    await this.ctx.storage.put('checkpoint', checkpoint);

    const refreshed = await findMissionRunById(db, checkpoint.runId);
    const observationRows = await listObservationsByRun(db, checkpoint.runId);
    const link =
      refreshed != null
        ? buildMissionLinkStateFromRows(refreshed, observationRows)
        : this.fallbackLink(checkpoint, confirmedSequence);

    // Incluir avances de fuente/pending durante el corte (no sólo el cambio connected→disconnected).
    const sourceAdvanced = sourceSequence !== sourceSequenceBefore;
    if (
      linkChanged ||
      sourceAdvanced ||
      newlyPersisted.length > 0 ||
      newlyPersistedNotices.length > 0
    ) {
      this.broadcast({ type: 'link', runId: checkpoint.runId, link });
    }

    for (const observation of newlyPersisted) {
      this.broadcast({ type: 'observation', observation });
    }
    for (const notice of newlyPersistedNotices) {
      this.broadcast({ type: 'notice', notice });
    }

    // Análisis de avisos relevantes: encolar en D1 y procesar fuera de la sección crítica
    // (waitUntil). La espera de OpenAI no debe frenar el tick ni el tablero (ADR-0008 / T7).
    const analysesToProcess = await this.enqueueAnalysesForNotices(
      checkpoint.runId,
      newlyPersistedNotices,
    );
    // Reconciliar avisos ya recibidos cuyo enqueue falló en un tick anterior.
    try {
      const reconciled = await reconcileMissingEventAnalyses(this.env, checkpoint.runId);
      for (const analysis of reconciled) {
        this.broadcast({ type: 'analysis', analysis });
        if (analysis.status === 'pending' || analysis.status === 'failed') {
          analysesToProcess.push(analysis);
        }
      }
    } catch (error) {
      console.error('No se pudo reconciliar análisis faltantes', checkpoint.runId, error);
    }

    if (completed) {
      this.broadcast({
        type: 'status',
        runId: checkpoint.runId,
        status: 'completed',
        confirmedSequence,
        totalSequences: checkpoint.totalSequences,
        link,
      });
      await this.ctx.storage.deleteAlarm();
      this.scheduleAnalysisWork(analysesToProcess);
      return;
    }

    // Reprogramar según el avance de la fuente (no sólo lo recibido).
    const nextStepIndex = Math.floor(sourceSequence / roverCount);
    const nextDueWall =
      checkpoint.startedAtWallMs + nextStepIndex * (checkpoint.stepWallMs || DEMO_STEP_WALL_MS);
    const delay = Math.max(50, nextDueWall - Date.now());
    await this.ctx.storage.setAlarm(Date.now() + delay);
    this.scheduleAnalysisWork(analysesToProcess);
  }

  private async enqueueAnalysesForNotices(
    runId: string,
    notices: MissionNotice[],
  ): Promise<EventAnalysis[]> {
    const analysesToProcess: EventAnalysis[] = [];
    for (const notice of notices) {
      try {
        const analysis = await enqueueEventAnalysis(this.env, { runId, notice });
        this.broadcast({ type: 'analysis', analysis });
        if (analysis.status === 'pending' || analysis.status === 'failed') {
          analysesToProcess.push(analysis);
        }
      } catch (error) {
        console.error('No se pudo encolar el análisis del aviso', notice.noticeId, error);
      }
    }
    return analysesToProcess;
  }

  /**
   * Dispara el trabajo de IA tras programar la siguiente alarma (o al completar).
   * Un solo calendario de alarmas del DO; la inferencia no bloquea el avance.
   */
  private scheduleAnalysisWork(analyses: EventAnalysis[]): void {
    for (const analysis of analyses) {
      this.ctx.waitUntil(
        processEventAnalysis(this.env, analysis.analysisId)
          .then((result) => {
            this.broadcast({ type: 'analysis', analysis: result });
          })
          .catch((error: unknown) => {
            console.error('Fallo al procesar análisis de evento', analysis.analysisId, error);
          }),
      );
    }
  }

  private fallbackLink(
    checkpoint: CoordinatorCheckpoint,
    confirmedSequence: number,
  ): MissionLinkState {
    return {
      status: checkpoint.linkStatus,
      lastReceivedAt: null,
      lastReceivedAgeMs: null,
      lastKnownByRover: [],
      pendingCaptureCount: Math.max(0, checkpoint.sourceSequence - confirmedSequence),
      sourceSequence: checkpoint.sourceSequence,
    };
  }

  private async sendSnapshot(ws: WebSocket, afterSequence: number): Promise<void> {
    const runId = (await this.ctx.storage.get<string>('runId')) ?? null;
    if (!runId) {
      this.send(ws, {
        type: 'error',
        code: 'not_bound',
        message: 'Coordinador sin ejecución vinculada',
      });
      return;
    }

    const db = createDb(this.env.DB);
    const run = await findMissionRunById(db, runId);
    if (!run) {
      this.send(ws, { type: 'error', code: 'run_not_found', message: 'Ejecución no encontrada' });
      return;
    }

    const rows = await listObservationsByRun(db, runId, afterSequence);
    const allRows = afterSequence > 0 ? await listObservationsByRun(db, runId) : rows;
    const observations = rows.map(rowToMissionObservation);
    const noticeRows = await listFindingsByRun(db, runId);
    const notices = noticeRows.map(rowToMissionNotice);
    const analysisRows = await listEventAnalysesByRun(db, runId);
    const analyses = analysisRows.map(rowToEventAnalysis);
    const status = (run.status as MissionRunStatus) || 'pending';
    const link = buildMissionLinkStateFromRows(run, allRows);

    this.send(ws, {
      type: 'snapshot',
      runId,
      status,
      confirmedSequence: run.confirmedSequence ?? 0,
      totalSequences: run.totalSequences ?? null,
      link,
      observations,
      notices,
      analyses,
    });
  }

  private broadcast(message: MissionWsServerMessage): void {
    const text = JSON.stringify(message);
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send(text);
      } catch {
        // cliente desconectado
      }
    }
  }

  private send(ws: WebSocket, message: MissionWsServerMessage): void {
    try {
      ws.send(JSON.stringify(message));
    } catch {
      // ignore
    }
  }
}
