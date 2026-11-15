import type {
  GetMissionConversationResponse,
  MissionAvailableContext,
  MissionObservation,
  MissionRunDetail,
} from '@agrover/contracts';
import {
  createControlledOpenAiFetch,
  createRoveritoTools,
  installOpenAiHttpFetch,
} from '@agrover/rovertito';
import { env, exports } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';

import { createMissionDataAccess } from '../src/ai/data-access';
import { accumulateTokenUsage } from '../src/ai/usage';
import '../src/index';

const origin = 'http://127.0.0.1:5173';

beforeEach(() => {
  installOpenAiHttpFetch(createControlledOpenAiFetch());
  // Clave ficticia: las pruebas usan el fetch controlado, no OpenAI real.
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

async function getAvailableContext(runId: string): Promise<MissionAvailableContext> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}/available-context`, {
      headers: { Origin: origin },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as MissionAvailableContext;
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

describe('RoVertito chat (comportamiento público)', () => {
  it('degrada con claridad si falta OPENAI_API_KEY', async () => {
    env.OPENAI_API_KEY = '';
    const created = await createRun();

    const status = await exports.default.fetch(
      new Request('https://example.com/ai/status', { headers: { Origin: origin } }),
    );
    expect(status.status).toBe(200);
    const statusBody = (await status.json()) as {
      openaiConfigured: boolean;
      model: string;
      package: string;
    };
    expect(statusBody.openaiConfigured).toBe(false);
    expect(statusBody.model).toBe('gpt-6-luna');
    expect(statusBody.package).toBe('@agrover/rovertito');

    const conversation = await exports.default.fetch(
      new Request(`https://example.com/runs/${encodeURIComponent(created.runId)}/conversation`, {
        headers: { Origin: origin },
      }),
    );
    expect(conversation.status).toBe(200);
    const body = (await conversation.json()) as GetMissionConversationResponse;
    expect(body.openaiConfigured).toBe(false);
    expect(body.conversation.runId).toBe(created.runId);
    expect(body.conversation.messages).toEqual([]);

    const post = await exports.default.fetch(
      new Request(
        `https://example.com/runs/${encodeURIComponent(created.runId)}/conversation/messages`,
        {
          method: 'POST',
          headers: {
            Origin: origin,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ content: '¿Qué hay?' }),
        },
      ),
    );
    expect(post.status).toBe(503);
    const errorBody = (await post.json()) as { code?: string; error: string };
    expect(errorBody.code).toBe('openai_not_configured');
    expect(errorBody.error).toMatch(/OPENAI_API_KEY/i);
  });

  it('conserva la conversación por ejecución y no mezcla historiales', async () => {
    const first = await createRun();
    const second = await createRun();

    const post = await exports.default.fetch(
      new Request(
        `https://example.com/runs/${encodeURIComponent(first.runId)}/conversation/messages`,
        {
          method: 'POST',
          headers: {
            Origin: origin,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ content: 'Resumí lo recibido por la plataforma' }),
        },
      ),
    );
    expect(post.status).toBe(200);
    expect(post.headers.get('Content-Type')).toMatch(/text\/event-stream/);
    const streamed = await readSseText(post);
    expect(streamed.length).toBeGreaterThan(0);
    expect(streamed).toMatch(/ai_interpretation|observaciones|Ejecución/i);

    const firstConversation = (await (
      await exports.default.fetch(
        new Request(`https://example.com/runs/${encodeURIComponent(first.runId)}/conversation`, {
          headers: { Origin: origin },
        }),
      )
    ).json()) as GetMissionConversationResponse;

    expect(firstConversation.conversation.runId).toBe(first.runId);
    expect(firstConversation.conversation.messages.length).toBeGreaterThanOrEqual(2);
    expect(firstConversation.conversation.messages[0]?.role).toBe('user');
    expect(firstConversation.conversation.messages.at(-1)?.role).toBe('assistant');
    expect(firstConversation.conversation.messages.at(-1)?.status).toBe('complete');
    expect(firstConversation.conversation.messages.at(-1)?.provenance).toBe('ai_interpretation');
    expect(firstConversation.conversation.messages.at(-1)?.model).toBe('gpt-6-luna');
    // Fixture: tool-call 20 + respuesta 70 = 90 (acumulado, no sobrescrito).
    expect(firstConversation.conversation.messages.at(-1)?.usage?.totalTokens).toBe(90);
    expect(firstConversation.conversation.messages.at(-1)?.usage?.inputTokens).toBe(52);
    expect(firstConversation.conversation.messages.at(-1)?.usage?.outputTokens).toBe(38);

    const secondConversation = (await (
      await exports.default.fetch(
        new Request(`https://example.com/runs/${encodeURIComponent(second.runId)}/conversation`, {
          headers: { Origin: origin },
        }),
      )
    ).json()) as GetMissionConversationResponse;
    expect(secondConversation.conversation.runId).toBe(second.runId);
    expect(secondConversation.conversation.messages).toEqual([]);
    expect(secondConversation.conversation.conversationId).not.toBe(
      firstConversation.conversation.conversationId,
    );
  });

  it('crea una sola conversación por ejecución/canal ante solicitudes concurrentes', async () => {
    const created = await createRun();
    const [a, b] = await Promise.all([
      exports.default.fetch(
        new Request(`https://example.com/runs/${encodeURIComponent(created.runId)}/conversation`, {
          headers: { Origin: origin },
        }),
      ),
      exports.default.fetch(
        new Request(`https://example.com/runs/${encodeURIComponent(created.runId)}/conversation`, {
          headers: { Origin: origin },
        }),
      ),
    ]);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    const bodyA = (await a.json()) as GetMissionConversationResponse;
    const bodyB = (await b.json()) as GetMissionConversationResponse;
    expect(bodyA.conversation.conversationId).toBe(bodyB.conversation.conversationId);

    const count = await env.DB.prepare(
      `SELECT COUNT(*) AS c FROM conversations WHERE run_id = ? AND channel = 'dashboard'`,
    )
      .bind(created.runId)
      .first<{ c: number }>();
    expect(count?.c).toBe(1);
  });

  it('las herramientas respetan available-context canónico (estado, detalle y POWER)', async () => {
    const created = await createRun();
    await startRun(created.runId);

    // Avanza un paso para tener al menos una observación recibida.
    const { runDurableObjectAlarm, runInDurableObject } = await import('cloudflare:test');
    const stub = env.MISSION_RUN.get(env.MISSION_RUN.idFromName(created.runId));
    await runInDurableObject(stub as never, async (_instance, state) => {
      const checkpoint = await state.storage.get<{
        startedAtWallMs: number;
        stepWallMs: number;
      }>('checkpoint');
      expect(checkpoint).toBeTruthy();
      if (!checkpoint) {
        return;
      }
      checkpoint.startedAtWallMs = Date.now() - checkpoint.stepWallMs;
      await state.storage.put('checkpoint', checkpoint);
      await state.storage.setAlarm(Date.now() + 20);
    });
    await runDurableObjectAlarm(stub as never);

    const context = await getAvailableContext(created.runId);
    expect(context.runStatus).toBe('running');
    expect(context.observationIds.length).toBeGreaterThan(0);
    expect(context.power).not.toBeNull();

    const tools = createRoveritoTools(createMissionDataAccess(env, created.runId));
    const [getAvailable, getObservation, getNotice, getPower] = tools;

    const available = await getAvailable.execute!({});
    expect(available.availability).toBe('platform_received_only');
    expect(available.runStatus).toBe(context.runStatus);
    expect(available.observationIds).toEqual(context.observationIds);
    expect(available.noticeIds).toEqual(context.noticeIds);
    expect(available.pendingCaptureCount).toBe(context.link.pendingCaptureCount);
    expect(available.powerStatus).toBe(context.power?.status ?? null);
    expect(available.powerProvenance).toBe(context.power?.provenance ?? null);

    const firstObservationId = context.observationIds[0]!;
    const found = await getObservation.execute!({ observationId: firstObservationId });
    expect(found.found).toBe(true);
    expect((found.observation as MissionObservation | null)?.observationId).toBe(
      firstObservationId,
    );

    const denied = await getObservation.execute!({
      observationId: 'obs:pending-not-received',
    });
    expect(denied.found).toBe(false);
    expect(denied.reason).toMatch(/no forma parte del contexto disponible/i);

    if (context.noticeIds[0]) {
      const notice = await getNotice.execute!({ noticeId: context.noticeIds[0] });
      expect(notice.found).toBe(true);
    }

    const power = await getPower.execute!({});
    expect(power.available).toBe(true);
    expect(power.power).not.toBeNull();
  });

  it('persiste fallo controlado cuando el proveedor HTTP responde error', async () => {
    installOpenAiHttpFetch(
      createControlledOpenAiFetch({
        mode: 'http_error',
        errorStatus: 429,
        errorMessage: 'Cuota del proveedor agotada (fixture controlado)',
      }),
    );

    const created = await createRun();
    const post = await exports.default.fetch(
      new Request(
        `https://example.com/runs/${encodeURIComponent(created.runId)}/conversation/messages`,
        {
          method: 'POST',
          headers: {
            Origin: origin,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ content: '¿Estado de la ejecución?' }),
        },
      ),
    );
    expect(post.status).toBe(200);
    await post.text();

    const conversation = (await (
      await exports.default.fetch(
        new Request(`https://example.com/runs/${encodeURIComponent(created.runId)}/conversation`, {
          headers: { Origin: origin },
        }),
      )
    ).json()) as GetMissionConversationResponse;

    const assistant = conversation.conversation.messages.at(-1);
    expect(assistant?.role).toBe('assistant');
    expect(assistant?.status).toBe('failed');
    expect(assistant?.error?.message).toMatch(/cuota|proveedor|agotada|error/i);
  });

  it('accumulateTokenUsage suma vueltas del tool loop', () => {
    const first = { inputTokens: 12, outputTokens: 8, totalTokens: 20 };
    const second = { inputTokens: 40, outputTokens: 30, totalTokens: 70 };
    expect(accumulateTokenUsage(first, second)).toEqual({
      inputTokens: 52,
      outputTokens: 38,
      totalTokens: 90,
    });
  });

  it('durante un corte la respuesta se basa en lo recibido, no en pendientes', async () => {
    const { runDurableObjectAlarm, runInDurableObject } = await import('cloudflare:test');
    const { DEMO_DISCONNECT_START_STEP_INDEX } = await import('../src/simulation/demo-link');

    type Checkpoint = {
      startedAtWallMs: number;
      stepWallMs: number;
      roverCount: number;
      localConfirmedSequence: number;
      sourceSequence: number;
      totalSequences: number;
      linkStatus: 'connected' | 'disconnected';
    };

    const created = await createRun();
    await startRun(created.runId);
    const stub = env.MISSION_RUN.get(env.MISSION_RUN.idFromName(created.runId));

    for (let step = 0; step <= DEMO_DISCONNECT_START_STEP_INDEX; step += 1) {
      await runInDurableObject(stub as never, async (_instance, state) => {
        const checkpoint = await state.storage.get<Checkpoint>('checkpoint');
        expect(checkpoint).toBeTruthy();
        if (!checkpoint) {
          return;
        }
        checkpoint.startedAtWallMs = Date.now() - step * checkpoint.stepWallMs;
        await state.storage.put('checkpoint', checkpoint);
        await state.storage.setAlarm(Date.now() + 20);
      });
      await runDurableObjectAlarm(stub as never);
    }

    const context = await getAvailableContext(created.runId);
    expect(context.link.status).toBe('disconnected');
    expect(context.link.pendingCaptureCount).toBeGreaterThan(0);

    const post = await exports.default.fetch(
      new Request(
        `https://example.com/runs/${encodeURIComponent(created.runId)}/conversation/messages`,
        {
          method: 'POST',
          headers: {
            Origin: origin,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ content: '¿Qué observaciones tenés ahora?' }),
        },
      ),
    );
    expect(post.status).toBe(200);
    const streamed = await readSseText(post);
    expect(streamed).toMatch(/desconectado|pendientes no recibidas|enlace disconnected/i);
    expect(streamed).toMatch(/estado canónico running|estado canónico/i);

    for (const observationId of context.observationIds) {
      expect(streamed).toContain(observationId);
    }
    // IDs retenidos en plataforma, no inventados / pendientes.
    expect(streamed).not.toMatch(/obs:pending/);
    expect(context.observationIds.every((id) => !id.includes('pending'))).toBe(true);
  });
});

describe('RoVertito integración OpenAI acotada', () => {
  it('puede llamar al proveedor real cuando OPENAI_LIVE_TEST=1 y hay clave real', async () => {
    const processEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } })
      .process?.env;
    const liveEnabled = processEnv?.OPENAI_LIVE_TEST === '1';
    const realKey = processEnv?.OPENAI_API_KEY;
    const looksFake =
      !realKey ||
      realKey === 'sk-test-controlled' ||
      realKey.startsWith('sk-test-') ||
      realKey.trim().length < 20;

    if (!liveEnabled || looksFake) {
      // Opt-in: evita gastar cuota y no falla la suite repetible.
      expect(liveEnabled && !looksFake).toBe(false);
      return;
    }

    installOpenAiHttpFetch(null);
    env.OPENAI_API_KEY = realKey;

    const created = await createRun();
    const response = await exports.default.fetch(
      new Request(
        `https://example.com/runs/${encodeURIComponent(created.runId)}/conversation/messages`,
        {
          method: 'POST',
          headers: {
            Origin: origin,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            content: 'En una frase: ¿hay observaciones recibidas? Citá ids si existen.',
          }),
        },
      ),
    );
    expect(response.status).toBe(200);
    const text = await readSseText(response);
    expect(text.length).toBeGreaterThan(0);

    const conversation = (await (
      await exports.default.fetch(
        new Request(`https://example.com/runs/${encodeURIComponent(created.runId)}/conversation`, {
          headers: { Origin: origin },
        }),
      )
    ).json()) as GetMissionConversationResponse;
    const assistant = conversation.conversation.messages.at(-1);
    expect(assistant?.role).toBe('assistant');
    expect(assistant?.status).toBe('complete');
    expect(assistant?.usage).not.toBeNull();
  }, 60_000);
});
