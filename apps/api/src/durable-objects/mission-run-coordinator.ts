import type {
  MissionNotice,
  MissionObservation,
  MissionRunStatus,
  MissionWsClientMessage,
  MissionWsServerMessage,
  RepresentedRover,
  ScenarioContext,
} from '@agrover/contracts';
import {
  createDb,
  findMissionRunById,
  insertFindingIfAbsent,
  insertObservationIfAbsent,
  listFindingsByRun,
  listObservationsByRun,
  updateMissionRunCursor,
} from '@agrover/db';
import { DurableObject } from 'cloudflare:workers';

import { rowToMissionNotice, rowToMissionObservation } from '../runs/serialize';
import { scriptedNoticeForSequence } from '../simulation/demo-notices';
import {
  DEMO_MAX_CATCH_UP_STEPS,
  DEMO_STEP_COUNT,
  DEMO_STEP_WALL_MS,
  buildSimulationPlan,
  generateRoverSample,
  nextSequencesToPersist,
  observationIdFor,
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
  /** Pista local; se reconcilia con D1.confirmedSequence. */
  localConfirmedSequence: number;
}

/**
 * Durable Object por ejecución (runId).
 * Coordina el avance de la simulación (alarmas), confirma en D1 y difunde por WebSocket.
 * El historial canónico permanece en D1 (ADR-0010).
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
    // Compat date ≥ 2026-04-07: el runtime responde al Close; llamar close() sigue siendo seguro.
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
      await this.ctx.storage.put('checkpoint', existing);
      await this.ctx.storage.put('scenarioJson', JSON.stringify(body.scenario));
      await this.ctx.storage.put('roversJson', JSON.stringify(body.rovers));

      // ADR-0010: D1 es canónico. Un start atrasado no puede resucitar running tras completed.
      const canonicalStatus = this.canonicalRunStatus(run?.status);
      if (canonicalStatus === 'running' && (await this.ctx.storage.getAlarm()) == null) {
        await this.ctx.storage.setAlarm(nowWall);
      }
      this.broadcast({
        type: 'status',
        runId: body.runId,
        status: canonicalStatus,
        confirmedSequence: existing.localConfirmedSequence,
        totalSequences: existing.totalSequences,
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
    };

    await this.ctx.storage.put('runId', body.runId);
    await this.ctx.storage.put('checkpoint', checkpoint);
    await this.ctx.storage.put('scenarioJson', JSON.stringify(body.scenario));
    await this.ctx.storage.put('roversJson', JSON.stringify(body.rovers));

    // Sólo rearma si D1 sigue en running (un handoff tardío puede llegar tras completed).
    if (canonicalStatus === 'running') {
      await this.ctx.storage.setAlarm(nowWall);
    }

    this.broadcast({
      type: 'status',
      runId: body.runId,
      status: canonicalStatus,
      confirmedSequence,
      totalSequences,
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
   * - Reconcilia el cursor con D1.
   * - Persiste antes de publicar.
   * - Tolera alarmas repetidas o atrasadas sin duplicar observaciones.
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

    const confirmedFromD1 = run.confirmedSequence ?? 0;
    const confirmedSequence = Math.max(confirmedFromD1, checkpoint.localConfirmedSequence);

    const elapsedWallMs = Date.now() - checkpoint.startedAtWallMs;
    const targetSequence = targetSequenceFromElapsed({
      elapsedWallMs,
      stepWallMs: checkpoint.stepWallMs || DEMO_STEP_WALL_MS,
      roverCount: checkpoint.roverCount || rovers.length,
      totalSequences: checkpoint.totalSequences,
    });

    const sequences = nextSequencesToPersist({
      confirmedSequence,
      targetSequence,
      roverCount: checkpoint.roverCount || rovers.length,
      maxCatchUpSteps: DEMO_MAX_CATCH_UP_STEPS,
    });

    const newlyPersisted: MissionObservation[] = [];
    const newlyPersistedNotices: MissionNotice[] = [];
    let latestSequence = confirmedSequence;

    for (const sequence of sequences) {
      const payload = generateRoverSample({
        seed,
        sequence,
        scenario,
        rovers,
        stepCount: checkpoint.stepCount || DEMO_STEP_COUNT,
      });
      const capturedAt = new Date(payload.simulatedAt);
      const receivedAt = new Date();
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
        latestSequence = sequence;
      } else {
        // Ya existía (alarma repetida): el cursor igual puede avanzar.
        latestSequence = Math.max(latestSequence, sequence);
      }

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

      // Avisos del guion: se confirman en D1 con id estable (idempotente ante reintentos).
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
    }

    const completed = latestSequence >= checkpoint.totalSequences;
    const nextStatus: MissionRunStatus = completed ? 'completed' : 'running';

    if (latestSequence > confirmedFromD1 || completed) {
      await updateMissionRunCursor(db, checkpoint.runId, latestSequence, new Date(), nextStatus);
    }

    checkpoint.localConfirmedSequence = latestSequence;
    await this.ctx.storage.put('checkpoint', checkpoint);

    for (const observation of newlyPersisted) {
      this.broadcast({ type: 'observation', observation });
    }
    for (const notice of newlyPersistedNotices) {
      this.broadcast({ type: 'notice', notice });
    }

    if (completed) {
      this.broadcast({
        type: 'status',
        runId: checkpoint.runId,
        status: 'completed',
        confirmedSequence: latestSequence,
        totalSequences: checkpoint.totalSequences,
      });
      await this.ctx.storage.deleteAlarm();
      return;
    }

    // Reprogramar: si aún hay atraso, despertar pronto; si no, al próximo paso.
    const nextStepIndex = Math.floor(latestSequence / (checkpoint.roverCount || 1));
    const nextDueWall =
      checkpoint.startedAtWallMs + nextStepIndex * (checkpoint.stepWallMs || DEMO_STEP_WALL_MS);
    const delay = Math.max(50, nextDueWall - Date.now());
    await this.ctx.storage.setAlarm(Date.now() + delay);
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
    const observations = rows.map(rowToMissionObservation);
    const noticeRows = await listFindingsByRun(db, runId);
    const notices = noticeRows.map(rowToMissionNotice);
    const status = (run.status as MissionRunStatus) || 'pending';

    this.send(ws, {
      type: 'snapshot',
      runId,
      status,
      confirmedSequence: run.confirmedSequence ?? 0,
      totalSequences: run.totalSequences ?? null,
      observations,
      notices,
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
