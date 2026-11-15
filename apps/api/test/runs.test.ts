import type { MissionRunDetail } from '@agrover/contracts';
import { exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import '../src/index';

const origin = 'http://127.0.0.1:5173';

async function createRun(body?: unknown): Promise<Response> {
  return exports.default.fetch(
    new Request('https://example.com/runs', {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}

async function getRun(runId: string): Promise<Response> {
  return exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}`, {
      headers: { Origin: origin },
    }),
  );
}

describe('Ejecuciones de misión (comportamiento público)', () => {
  it('crea una ejecución con identidad, estado inicial, escenario sintético y rovers', async () => {
    const response = await createRun({});
    expect(response.status).toBe(201);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(origin);

    const detail = (await response.json()) as MissionRunDetail;
    expect(detail.runId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(detail.status).toBe('pending');
    expect(detail.confirmedSequence).toBe(0);
    expect(detail.totalSequences).toBeNull();
    expect(detail.link.status).toBe('connected');
    expect(detail.link.pendingCaptureCount).toBe(0);
    expect(detail.link.sourceSequence).toBe(0);
    expect(detail.link.lastReceivedAt).toBeNull();
    expect(detail.scenario.provenance).toBe('synthetic');
    expect(detail.scenario.crop.length).toBeGreaterThan(0);
    expect(detail.scenario.growthStage.length).toBeGreaterThan(0);
    expect(detail.scenario.zone.label.length).toBeGreaterThan(0);
    expect(detail.scenario.period.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(detail.scenario.period.endDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(detail.scenario.parameters.length).toBeGreaterThan(0);
    expect(detail.rovers.length).toBeGreaterThan(0);
    expect(detail.rovers.every((rover) => rover.label.includes('T.A.T.U.'))).toBe(true);
    // El escenario no fija el producto a maíz.
    expect(detail.scenario.crop.toLowerCase()).not.toBe('maíz');
    expect(detail.scenario.crop.toLowerCase()).not.toBe('maiz');
  });

  it('persiste en D1 y recupera la misma ejecución tras una nueva consulta', async () => {
    const createdResponse = await createRun({ scenarioKey: 'demo-default' });
    expect(createdResponse.status).toBe(201);
    const created = (await createdResponse.json()) as MissionRunDetail;

    const fetchedResponse = await getRun(created.runId);
    expect(fetchedResponse.status).toBe(200);
    const fetched = (await fetchedResponse.json()) as MissionRunDetail;

    expect(fetched).toEqual(created);
  });

  it('distingue ejecuciones distintas al crear de nuevo', async () => {
    const first = (await (await createRun()).json()) as MissionRunDetail;
    const second = (await (await createRun()).json()) as MissionRunDetail;
    expect(first.runId).not.toBe(second.runId);
  });

  it('responde 404 para una ejecución inexistente', async () => {
    const response = await getRun('00000000-0000-4000-8000-000000000000');
    expect(response.status).toBe(404);
    const body = (await response.json()) as { code?: string };
    expect(body.code).toBe('run_not_found');
  });

  it('rechaza un scenarioKey desconocido', async () => {
    const response = await createRun({ scenarioKey: 'no-existe' });
    expect(response.status).toBe(404);
    const body = (await response.json()) as { code?: string };
    expect(body.code).toBe('scenario_not_found');
  });

  it('rechaza un scenarioKey con tipo inválido sin romper CORS', async () => {
    const response = await createRun({ scenarioKey: 42 });
    expect(response.status).toBe(400);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(origin);
    const body = (await response.json()) as { code?: string; error?: string };
    expect(body.code).toBe('invalid_request');
    expect(body.error).toMatch(/scenarioKey/i);
  });

  it('vincula el Durable Object a la ejecución creada', async () => {
    const created = (await (await createRun()).json()) as MissionRunDetail;
    const ping = await exports.default.fetch(
      new Request(`https://example.com/runs/${created.runId}/ping`, {
        headers: { Origin: origin },
      }),
    );
    expect(ping.status).toBe(200);
    const body = (await ping.json()) as { ok: boolean; runId: string | null };
    expect(body.ok).toBe(true);
    expect(body.runId).toBe(created.runId);
  });
});
