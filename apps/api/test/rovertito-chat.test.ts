import type {
  GetMissionConversationResponse,
  GetPowerContextResponse,
  ListObservationsResponse,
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
import { ABANDONED_STREAMING_MS } from '../src/ai/service';
import { accumulateTokenUsage } from '../src/ai/usage';
import { advanceWallToStep, listObservations } from './mission-test-helpers';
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
    // Fixture sin observaciones: available(20) + POWER(20) + texto(70) = 110 acumulado.
    expect(firstConversation.conversation.messages.at(-1)?.usage?.totalTokens).toBe(110);
    expect(firstConversation.conversation.messages.at(-1)?.usage?.inputTokens).toBe(64);
    expect(firstConversation.conversation.messages.at(-1)?.usage?.outputTokens).toBe(46);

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
    await advanceWallToStep(created.runId, 1);

    const context = await getAvailableContext(created.runId);
    const publicObservations = await listObservations(created.runId);
    const powerResponse = await exports.default.fetch(
      new Request(
        `https://example.com/runs/${encodeURIComponent(created.runId)}/power-context`,
        { headers: { Origin: origin } },
      ),
    );
    expect(powerResponse.status).toBe(200);
    const publicPower = (await powerResponse.json()) as GetPowerContextResponse;

    expect(context.runStatus).toBe('running');
    expect(context.observationIds.length).toBeGreaterThan(0);
    expect(context.observationIds).toEqual(
      publicObservations.observations.map((item) => item.observationId),
    );
    expect(context.power).not.toBeNull();
    expect(context.power?.contextId).toBe(publicPower.power.contextId);

    const tools = createRoveritoTools(createMissionDataAccess(env, created.runId));
    const [getAvailable, getObservation, , getPower] = tools;

    const available = await getAvailable.execute!({});
    expect(available.availability).toBe('platform_received_only');
    expect(available.runStatus).toBe(context.runStatus);
    expect(available.observationIds).toEqual(context.observationIds);
    expect(available.noticeIds).toEqual(context.noticeIds);
    expect(available.pendingCaptureCount).toBe(context.link.pendingCaptureCount);
    expect(available.powerStatus).toBe(publicPower.power.status);
    expect(available.powerProvenance).toBe(publicPower.power.provenance);

    const canonical = publicObservations.observations[0]!;
    const found = await getObservation.execute!({ observationId: canonical.observationId });
    expect(found.found).toBe(true);
    const toolObservation = found.observation as MissionObservation;
    expect(toolObservation.observationId).toBe(canonical.observationId);
    expect(toolObservation.sequence).toBe(canonical.sequence);
    expect(toolObservation.roverId).toBe(canonical.roverId);
    expect(toolObservation.capturedAt).toBe(canonical.capturedAt);
    expect(toolObservation.receivedAt).toBe(canonical.receivedAt);
    expect(toolObservation.payload).toEqual(canonical.payload);

    const power = await getPower.execute!({});
    expect(power.available).toBe(true);
    const toolPower = power.power as GetPowerContextResponse['power'];
    expect(toolPower.provenance).toBe('external_power');
    expect(toolPower.status).toBe(publicPower.power.status);
    expect(toolPower.contextId).toBe(publicPower.power.contextId);
    expect(toolPower.series.length).toBe(publicPower.power.series.length);
    expect(toolPower.parameters.map((item) => item.unit)).toEqual(
      publicPower.power.parameters.map((item) => item.unit),
    );
    expect(toolPower.series[0]?.date).toBe(publicPower.power.series[0]?.date);
    expect(toolPower.series[0]?.readings).toEqual(publicPower.power.series[0]?.readings);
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
    const second = { inputTokens: 12, outputTokens: 8, totalTokens: 20 };
    const third = { inputTokens: 40, outputTokens: 30, totalTokens: 70 };
    expect(accumulateTokenUsage(accumulateTokenUsage(first, second), third)).toEqual({
      inputTokens: 64,
      outputTokens: 46,
      totalTokens: 110,
    });
  });

  it('durante un corte la respuesta se basa en lo recibido, no en pendientes', async () => {
    const { DEMO_DISCONNECT_START_STEP_INDEX } = await import('../src/simulation/demo-link');

    const created = await createRun();
    await startRun(created.runId);

    for (let step = 0; step <= DEMO_DISCONNECT_START_STEP_INDEX; step += 1) {
      await advanceWallToStep(created.runId, step);
    }

    const context = await getAvailableContext(created.runId);
    const publicObservations: ListObservationsResponse = await listObservations(created.runId);
    const powerResponse = await exports.default.fetch(
      new Request(
        `https://example.com/runs/${encodeURIComponent(created.runId)}/power-context`,
        { headers: { Origin: origin } },
      ),
    );
    expect(powerResponse.status).toBe(200);
    const publicPower = (await powerResponse.json()) as GetPowerContextResponse;
    expect(context.link.status).toBe('disconnected');
    expect(context.link.pendingCaptureCount).toBeGreaterThan(0);
    expect(context.link.sourceSequence).toBeGreaterThan(context.confirmedSequence);
    expect(context.observationIds).toEqual(
      publicObservations.observations.map((item) => item.observationId),
    );

    const pendingSequenceIds: string[] = [];
    for (
      let sequence = context.confirmedSequence + 1;
      sequence <= context.link.sourceSequence;
      sequence += 1
    ) {
      pendingSequenceIds.push(`obs:${created.runId}:${sequence}`);
    }
    expect(pendingSequenceIds.length).toBe(context.link.pendingCaptureCount);

    const tools = createRoveritoTools(createMissionDataAccess(env, created.runId));
    const getObservation = tools[1];
    for (const pendingId of pendingSequenceIds) {
      expect(context.observationIds).not.toContain(pendingId);
      const denied = await getObservation.execute!({ observationId: pendingId });
      expect(denied.found).toBe(false);
      expect(denied.reason).toMatch(/no forma parte del contexto disponible/i);
    }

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
    expect(streamed).toContain(`secuencia confirmada ${context.confirmedSequence}`);

    const canonical = publicObservations.observations[0]!;
    expect(streamed).toContain(canonical.observationId);
    expect(streamed).toContain(`seq ${canonical.sequence}`);
    expect(streamed).toContain(canonical.capturedAt);
    for (const parameter of publicPower.power.parameters) {
      expect(streamed).toContain(parameter.unit);
    }
    expect(streamed).toContain(publicPower.power.series[0]?.date ?? '__missing_date__');

    for (const observationId of context.observationIds) {
      expect(streamed).toContain(observationId);
    }
    for (const pendingId of pendingSequenceIds) {
      expect(streamed).not.toContain(pendingId);
    }

    const conversation = (await (
      await exports.default.fetch(
        new Request(`https://example.com/runs/${encodeURIComponent(created.runId)}/conversation`, {
          headers: { Origin: origin },
        }),
      )
    ).json()) as GetMissionConversationResponse;
    // available(20) + observation(20) + power(20) + texto(70) = 130
    expect(conversation.conversation.messages.at(-1)?.usage?.totalTokens).toBe(130);
  });

  it('GET conserva streaming reciente y reconcilia abandonados tras el umbral', async () => {
    const created = await createRun();
    const conversation = (await (
      await exports.default.fetch(
        new Request(`https://example.com/runs/${encodeURIComponent(created.runId)}/conversation`, {
          headers: { Origin: origin },
        }),
      )
    ).json()) as GetMissionConversationResponse;
    const conversationId = conversation.conversation.conversationId;
    const messageId = crypto.randomUUID();
    const now = Date.now();

    await env.DB.prepare(
      `INSERT INTO conversation_messages (
        id, conversation_id, role, content, status, provenance, model,
        usage_json, error_json, created_at, updated_at
      ) VALUES (?, ?, 'assistant', 'parcial', 'streaming', 'ai_interpretation', 'gpt-6-luna',
        NULL, NULL, ?, ?)`,
    )
      .bind(messageId, conversationId, now, now)
      .run();

    const fresh = (await (
      await exports.default.fetch(
        new Request(`https://example.com/runs/${encodeURIComponent(created.runId)}/conversation`, {
          headers: { Origin: origin },
        }),
      )
    ).json()) as GetMissionConversationResponse;
    expect(fresh.conversation.messages.some((item) => item.messageId === messageId)).toBe(true);
    expect(fresh.conversation.messages.find((item) => item.messageId === messageId)?.status).toBe(
      'streaming',
    );

    const abandonedAt = now - (ABANDONED_STREAMING_MS + 5_000);
    await env.DB.prepare(`UPDATE conversation_messages SET updated_at = ? WHERE id = ?`)
      .bind(abandonedAt, messageId)
      .run();

    const reconciled = (await (
      await exports.default.fetch(
        new Request(`https://example.com/runs/${encodeURIComponent(created.runId)}/conversation`, {
          headers: { Origin: origin },
        }),
      )
    ).json()) as GetMissionConversationResponse;
    const assistant = reconciled.conversation.messages.find((item) => item.messageId === messageId);
    expect(assistant?.status).toBe('interrupted');
    expect(assistant?.error?.code).toBe('generation_abandoned');
    expect(assistant?.content).toBe('parcial');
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

