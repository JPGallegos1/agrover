import type {
  GetMissionConversationResponse,
  ListNoticesResponse,
  ListObservationsResponse,
  MissionAvailableContext,
  MissionRunDetail,
} from '@agrover/contracts';
import { createControlledOpenAiFetch, installOpenAiHttpFetch } from '@agrover/rovertito';
import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';

import '../src/index';
import {
  DEMO_CONTINGENCY_STEP_INDEX,
  DEMO_DAMAGE_STEP_INDEX,
} from '../src/simulation/demo-notices';

const origin = 'http://127.0.0.1:5173';
const WHATSAPP = 'whatsapp_simulated';

type Checkpoint = {
  startedAtWallMs: number;
  stepWallMs: number;
  roverCount: number;
  localConfirmedSequence: number;
  sourceSequence: number;
  totalSequences: number;
  linkStatus: 'connected' | 'disconnected';
};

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

async function startRun(runId: string): Promise<void> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}/start`, {
      method: 'POST',
      headers: { Origin: origin },
    }),
  );
  expect(response.status).toBe(200);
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
      const checkpoint = await storage.get<Checkpoint>('checkpoint');
      if (!checkpoint) {
        return;
      }
      const source = checkpoint.sourceSequence ?? checkpoint.localConfirmedSequence;
      const stepsDone = Math.floor(source / checkpoint.roverCount);
      checkpoint.startedAtWallMs = Date.now() - stepsDone * checkpoint.stepWallMs;
      await storage.put('checkpoint', checkpoint);
      if ((await storage.getAlarm()) == null) {
        await storage.setAlarm(Date.now() + 25);
      }
    });

    const didRun = await runDurableObjectAlarm(stub as never);
    if (!didRun) {
      break;
    }
    ran += 1;

    const detailResponse = await exports.default.fetch(
      new Request(`https://example.com/runs/${encodeURIComponent(runId)}`, {
        headers: { Origin: origin },
      }),
    );
    const detail = (await detailResponse.json()) as MissionRunDetail;
    if (detail.status === 'completed') {
      break;
    }
  }
  return ran;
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

async function getAvailableContext(runId: string): Promise<MissionAvailableContext> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}/available-context`, {
      headers: { Origin: origin },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as MissionAvailableContext;
}

async function getConversation(
  runId: string,
  channel?: string,
): Promise<GetMissionConversationResponse> {
  const url = new URL(
    `https://example.com/runs/${encodeURIComponent(runId)}/conversation`,
  );
  if (channel) {
    url.searchParams.set('channel', channel);
  }
  const response = await exports.default.fetch(
    new Request(url, { headers: { Origin: origin } }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as GetMissionConversationResponse;
}

async function postMessage(
  runId: string,
  content: string,
  channel: string,
): Promise<Response> {
  return exports.default.fetch(
    new Request(
      `https://example.com/runs/${encodeURIComponent(runId)}/conversation/messages?channel=${encodeURIComponent(channel)}`,
      {
        method: 'POST',
        headers: {
          Origin: origin,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ content, channel }),
      },
    ),
  );
}

async function readSseText(response: Response): Promise<string> {
  const raw = await response.text();
  const deltas: string[] = [];
  for (const block of raw.split('\n\n')) {
    const dataLines = block
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trimStart());
    if (dataLines.length === 0) {
      continue;
    }
    const payload = dataLines.join('\n');
    if (!payload || payload === '[DONE]') {
      continue;
    }
    try {
      const parsed: unknown = JSON.parse(payload);
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        (parsed as { type?: string }).type === 'TEXT_MESSAGE_CONTENT' &&
        typeof (parsed as { delta?: unknown }).delta === 'string'
      ) {
        deltas.push((parsed as { delta: string }).delta);
      }
    } catch {
      // ignore
    }
  }
  return deltas.join('');
}

describe('WhatsApp simulado (comportamiento público T8)', () => {
  it('rechaza un canal desconocido', async () => {
    const created = await createRun();
    const response = await exports.default.fetch(
      new Request(
        `https://example.com/runs/${encodeURIComponent(created.runId)}/conversation?channel=kapso`,
        { headers: { Origin: origin } },
      ),
    );
    expect(response.status).toBe(400);
    const body = (await response.json()) as { code?: string };
    expect(body.code).toBe('invalid_request');
  });

  it('conserva hilos distintos por canal sin mezclar mensajes', async () => {
    const created = await createRun();

    const waPost = await postMessage(
      created.runId,
      'Consulta desde WhatsApp simulado',
      WHATSAPP,
    );
    expect(waPost.status).toBe(200);
    expect(waPost.headers.get('X-Conversation-Channel')).toBe(WHATSAPP);
    await readSseText(waPost);

    const dashPost = await postMessage(
      created.runId,
      'Consulta desde el dashboard',
      'dashboard',
    );
    expect(dashPost.status).toBe(200);
    expect(dashPost.headers.get('X-Conversation-Channel')).toBe('dashboard');
    await readSseText(dashPost);

    const wa = await getConversation(created.runId, WHATSAPP);
    const dash = await getConversation(created.runId, 'dashboard');

    expect(wa.conversation.channel).toBe(WHATSAPP);
    expect(dash.conversation.channel).toBe('dashboard');
    expect(wa.conversation.conversationId).not.toBe(dash.conversation.conversationId);
    expect(wa.conversation.runId).toBe(created.runId);
    expect(dash.conversation.runId).toBe(created.runId);

    const waUsers = wa.conversation.messages.filter((m) => m.role === 'user');
    const dashUsers = dash.conversation.messages.filter((m) => m.role === 'user');
    expect(waUsers.some((m) => m.content.includes('WhatsApp simulado'))).toBe(true);
    expect(waUsers.some((m) => m.content.includes('desde el dashboard'))).toBe(false);
    expect(dashUsers.some((m) => m.content.includes('desde el dashboard'))).toBe(true);
    expect(dashUsers.some((m) => m.content.includes('WhatsApp simulado'))).toBe(false);
  });

  it('recorrido aviso → consulta → respuesta consistente con la fuente común', async () => {
    expect(DEMO_DAMAGE_STEP_INDEX).toBeLessThan(DEMO_CONTINGENCY_STEP_INDEX);

    const created = await createRun();
    await startRun(created.runId);
    await drainAlarms(created.runId);

    const notices = await listNotices(created.runId);
    expect(notices.notices.length).toBeGreaterThanOrEqual(2);

    const agronomic = notices.notices.find((n) => n.recipient === 'agronomist');
    const technical = notices.notices.find((n) => n.recipient === 'operations');
    expect(agronomic?.kind).toBe('visible_damage_indication');
    expect(technical?.kind).toBe('technical_contingency');
    expect(technical?.serviceEffect?.kind).toBe('pending_sector');
    expect(agronomic?.observationId).toBeTruthy();

    // El daño del guion llega con demora: el canal WA debe poder etiquetarlo
    // con delayedDelivery de la observación asociada (no restando relojes).
    const observations = await listObservations(created.runId);
    const damageObservation = observations.observations.find(
      (item) => item.observationId === agronomic?.observationId,
    );
    expect(damageObservation).toBeTruthy();
    expect(damageObservation?.delayedDelivery).toBe(true);
    expect(notices.link.status).toBe('connected');

    const context = await getAvailableContext(created.runId);
    expect(context.noticeIds).toEqual(
      expect.arrayContaining(notices.notices.map((n) => n.noticeId)),
    );
    expect(context.link.status).toBe('connected');

    const waConversation = await getConversation(created.runId, WHATSAPP);
    expect(waConversation.conversation.channel).toBe(WHATSAPP);
    expect(waConversation.conversation.messages).toEqual([]);

    const post = await postMessage(
      created.runId,
      '¿Qué avisos hay y a quién se dirigen? Citá los ids.',
      WHATSAPP,
    );
    expect(post.status).toBe(200);
    expect(post.headers.get('X-Conversation-Channel')).toBe(WHATSAPP);
    const streamed = await readSseText(post);
    expect(streamed.length).toBeGreaterThan(0);

    for (const notice of notices.notices) {
      expect(streamed).toContain(notice.noticeId);
    }
    expect(streamed).toMatch(/avisos|ai_interpretation|Ejecución/i);

    const after = await getConversation(created.runId, WHATSAPP);
    expect(after.conversation.messages.length).toBeGreaterThanOrEqual(2);
    expect(after.conversation.messages[0]?.role).toBe('user');
    expect(after.conversation.messages.at(-1)?.role).toBe('assistant');
    expect(after.conversation.messages.at(-1)?.status).toBe('complete');
    expect(after.conversation.messages.at(-1)?.provenance).toBe('ai_interpretation');

    // El hilo del dashboard permanece independiente.
    const dash = await getConversation(created.runId, 'dashboard');
    expect(dash.conversation.conversationId).not.toBe(after.conversation.conversationId);
    expect(dash.conversation.messages).toEqual([]);
  });

  it('durante el corte la consulta del canal simulado no ve avisos pendientes', async () => {
    const { DEMO_DISCONNECT_START_STEP_INDEX } = await import('../src/simulation/demo-link');

    const created = await createRun();
    await startRun(created.runId);

    for (let step = 0; step <= DEMO_DISCONNECT_START_STEP_INDEX; step += 1) {
      await withCoordinatorStorage(created.runId, async (storage) => {
        const checkpoint = await storage.get<Checkpoint>('checkpoint');
        expect(checkpoint).toBeTruthy();
        if (!checkpoint) {
          return;
        }
        checkpoint.startedAtWallMs = Date.now() - step * checkpoint.stepWallMs;
        await storage.put('checkpoint', checkpoint);
        await storage.setAlarm(Date.now() + 20);
      });
      await runDurableObjectAlarm(stubFor(created.runId) as never);
    }

    const context = await getAvailableContext(created.runId);
    expect(context.link.status).toBe('disconnected');
    expect(context.link.pendingCaptureCount).toBeGreaterThan(0);

    const notices = await listNotices(created.runId);
    for (const noticeId of context.noticeIds) {
      expect(notices.notices.some((n) => n.noticeId === noticeId)).toBe(true);
    }
    // El daño del guion aún no está recibido durante el corte.
    expect(
      notices.notices.some((n) => n.kind === 'visible_damage_indication'),
    ).toBe(false);

    const post = await postMessage(
      created.runId,
      '¿Qué avisos tenés ahora en la plataforma?',
      WHATSAPP,
    );
    expect(post.status).toBe(200);
    const streamed = await readSseText(post);
    expect(streamed).toMatch(/desconectado|pendientes no recibidas|enlace disconnected/i);
    for (const noticeId of context.noticeIds) {
      // Si no hay avisos recibidos, el controlado puede decir "sin avisos".
      if (context.noticeIds.length > 0) {
        expect(streamed).toContain(noticeId);
      }
    }
    expect(streamed).not.toMatch(/visible-damage-01/);
  });
});
