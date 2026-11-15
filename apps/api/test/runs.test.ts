import type {
  ApiErrorResponse,
  MissionRun,
  MissionRunListResponse,
  ScenarioListResponse,
} from '@agrover/contracts';
import { exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import '../src/index';

const origin = 'http://127.0.0.1:5173';

function api(path: string, init?: RequestInit): Promise<Response> {
  return exports.default.fetch(
    new Request(`https://example.com${path}`, {
      ...init,
      headers: { Origin: origin, 'Content-Type': 'application/json', ...init?.headers },
    }),
  );
}

async function createRun(body?: unknown): Promise<Response> {
  return api('/runs', {
    method: 'POST',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('ejecuciones de misión', () => {
  it('crea una ejecución con estado inicial, escenario sintético y rovers', async () => {
    const response = await createRun();

    expect(response.status).toBe(201);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(origin);
    const run = (await response.json()) as MissionRun;
    expect(run.runId).toMatch(/^[0-9a-f-]{36}$/);
    expect(run.status).toBe('pending');
    expect(run.scenario.provenance).toBe('synthetic');
    expect(run.scenario.crop).toBeTruthy();
    expect(run.scenario.cropStage).toBeTruthy();
    expect(run.scenario.zone.name).toBeTruthy();
    expect(run.scenario.period.start <= run.scenario.period.end).toBe(true);
    expect(run.scenario.parameters.length).toBeGreaterThan(0);
    expect(run.rovers.length).toBeGreaterThan(0);
    expect(run.rovers.every((rover) => rover.name.startsWith('T.A.T.U.'))).toBe(true);
  });

  it('recupera desde la API la misma ejecución creada', async () => {
    const created = (await (await createRun()).json()) as MissionRun;

    const response = await api(`/runs/${created.runId}`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(created);
  });

  it('distingue ejecuciones distintas y las lista de la más reciente a la más antigua', async () => {
    const first = (await (await createRun()).json()) as MissionRun;
    const second = (await (await createRun()).json()) as MissionRun;

    expect(second.runId).not.toBe(first.runId);
    const list = (await (await api('/runs')).json()) as MissionRunListResponse;
    const ids = list.runs.map((run) => run.runId);
    expect(ids).toContain(first.runId);
    expect(ids).toContain(second.runId);
    expect(ids.indexOf(second.runId)).toBeLessThanOrEqual(ids.indexOf(first.runId));
  });

  it('responde 404 ante una ejecución inexistente', async () => {
    const response = await api('/runs/no-existe');

    expect(response.status).toBe(404);
    expect(((await response.json()) as ApiErrorResponse).error).toBeTruthy();
  });

  it('rechaza un escenario desconocido o un cuerpo inválido', async () => {
    expect((await createRun({ scenarioKey: 'inexistente' })).status).toBe(400);
    expect((await api('/runs', { method: 'POST', body: '{no-json' })).status).toBe(400);
  });

  it('expone el catálogo de escenarios con su procedencia', async () => {
    const body = (await (await api('/scenarios')).json()) as ScenarioListResponse;

    expect(body.scenarios.length).toBeGreaterThan(0);
    expect(body.scenarios.every((scenario) => scenario.provenance === 'synthetic')).toBe(true);
  });
});
