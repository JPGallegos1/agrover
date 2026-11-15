import type {
  GetPowerContextResponse,
  MissionAvailableContext,
  MissionRunDetail,
} from '@agrover/contracts';
import { env, exports } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';

import '../src/index';
import { createPowerFixtureFetch, fixturePowerDailyOk } from '../src/power/fixtures';
import { installPowerHttpFetch } from '../src/power/http-fetch';
import {
  createDb,
  findPowerContextForRun,
  findReusableReadyPowerContext,
} from '@agrover/db';
import { buildCacheKey } from '../src/power/normalize';
import {
  POWER_COMMUNITY,
  POWER_PARAMETER_KEYS,
  POWER_TIME_STANDARD,
} from '../src/power/constants';

const origin = 'http://127.0.0.1:5173';

async function clearPowerTables(): Promise<void> {
  // Aísla cada caso: la caché por zona/período no debe filtrar mocks entre tests.
  await env.DB.prepare('DELETE FROM mission_run_power_contexts').run();
  await env.DB.prepare('DELETE FROM power_contexts').run();
}

beforeEach(async () => {
  await clearPowerTables();
  installPowerHttpFetch(createPowerFixtureFetch());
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

async function getPowerContext(runId: string): Promise<Response> {
  return exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}/power-context`, {
      headers: { Origin: origin },
    }),
  );
}

describe('Contexto NASA POWER (comportamiento público)', () => {
  it('consulta POWER para la zona/período del escenario y conserva procedencia externa', async () => {
    let powerHits = 0;
    installPowerHttpFetch(async (input, init) => {
      const url = String(input);
      if (url.includes('power.larc.nasa.gov')) {
        powerHits += 1;
        expect(url).toContain('latitude=-32.9442');
        expect(url).toContain('longitude=-60.6505');
        expect(url).toContain('start=20251201');
        expect(url).toContain('end=20251215');
        expect(url).toContain('community=AG');
        expect(url).toContain('time-standard=UTC');
        expect(url).toContain('T2M');
        expect(url).toContain('PRECTOTCORR');
      }
      return createPowerFixtureFetch()(input, init);
    });

    const created = await createRun();
    const response = await getPowerContext(created.runId);
    expect(response.status).toBe(200);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(origin);

    const body = (await response.json()) as GetPowerContextResponse;
    expect(body.runId).toBe(created.runId);
    expect(body.power.provenance).toBe('external_power');
    expect(body.power.status).toBe('ready');
    expect(body.power.provider).toMatch(/POWER/i);
    expect(body.power.apiVersion).toBe('v2.10.3');
    expect(body.power.timeStandard).toBe('UTC');
    expect(body.power.spatialScale.length).toBeGreaterThan(0);
    expect(body.power.zone.latitude).toBe(created.scenario.zone.latitude);
    expect(body.power.period.startDate).toBe(created.scenario.period.startDate);
    expect(body.power.parameters.map((item) => item.key)).toEqual([
      'T2M',
      'RH2M',
      'WS2M',
      'PRECTOTCORR',
    ]);
    expect(body.power.parameters.every((item) => item.unit.length > 0)).toBe(true);
    expect(body.power.series).toHaveLength(15);
    expect(body.power.presentationNote).toMatch(/no es una medición del T\.A\.T\.U/i);
    expect(body.power.presentationNote).toMatch(/pronóstico|diagnóstico/i);
    expect(body.power.error).toBeNull();
    expect(powerHits).toBe(1);

    // Distinto del escenario sintético.
    expect(created.scenario.provenance).toBe('synthetic');
    expect(body.power.provenance).not.toBe(created.scenario.provenance);
  });

  it('conserva faltantes como faltantes (fill −999) sin sustituirlos por ceros', async () => {
    installPowerHttpFetch(createPowerFixtureFetch({ includeMissingDay: true }));

    const created = await createRun();
    const body = (await (await getPowerContext(created.runId)).json()) as GetPowerContextResponse;

    expect(body.power.status).toBe('ready');
    expect(body.power.series).toHaveLength(15);
    const missingDay = body.power.series.find((day) => day.date === '2025-12-08');
    expect(missingDay).toBeDefined();
    expect(missingDay!.readings.every((reading) => reading.validity === 'missing')).toBe(true);
    expect(missingDay!.readings.every((reading) => reading.value === null)).toBe(true);
    expect(missingDay!.readings.some((reading) => reading.value === 0)).toBe(false);
  });

  it('reconciliá días ausentes del período como faltantes y rechaza payloads vacíos', async () => {
    installPowerHttpFetch(createPowerFixtureFetch({ omitTrailingDays: true }));
    const created = await createRun();
    const body = (await (await getPowerContext(created.runId)).json()) as GetPowerContextResponse;

    expect(body.power.status).toBe('ready');
    expect(body.power.series).toHaveLength(15);
    expect(body.power.series[0]?.date).toBe('2025-12-01');
    expect(body.power.series[0]?.readings.every((reading) => reading.validity === 'valid')).toBe(
      true,
    );
    const omitted = body.power.series.find((day) => day.date === '2025-12-15');
    expect(omitted).toBeDefined();
    expect(omitted!.readings.every((reading) => reading.validity === 'missing')).toBe(true);
    expect(omitted!.readings.every((reading) => reading.value === null)).toBe(true);

    await clearPowerTables();
    installPowerHttpFetch(createPowerFixtureFetch({ malformedBody: true }));
    const malformedRun = await createRun();
    const malformed = (await (
      await getPowerContext(malformedRun.runId)
    ).json()) as GetPowerContextResponse;
    expect(malformed.power.status).toBe('provider_error');
    expect(malformed.power.error?.code).toBe('power_malformed_payload');
    expect(malformed.power.series).toEqual([]);
  });

  it('trata valores no numéricos como faltantes y rechaza body null / series vacías', async () => {
    const base = fixturePowerDailyOk();
    installPowerHttpFetch(
      createPowerFixtureFetch({
        body: {
          ...base,
          properties: {
            parameter: {
              T2M: { '20251201': 'bad', '20251202': null, '20251203': true, '20251204': 21.5 },
              RH2M: base.properties?.parameter?.RH2M,
              WS2M: base.properties?.parameter?.WS2M,
              PRECTOTCORR: base.properties?.parameter?.PRECTOTCORR,
            },
          },
        },
      }),
    );
    const created = await createRun();
    const body = (await (await getPowerContext(created.runId)).json()) as GetPowerContextResponse;
    expect(body.power.status).toBe('ready');
    const day1 = body.power.series.find((day) => day.date === '2025-12-01');
    const t2m = day1?.readings.find((reading) => reading.key === 'T2M');
    expect(t2m?.validity).toBe('missing');
    expect(t2m?.value).toBeNull();
    const day4 = body.power.series.find((day) => day.date === '2025-12-04');
    expect(day4?.readings.find((reading) => reading.key === 'T2M')?.validity).toBe('valid');

    await clearPowerTables();
    installPowerHttpFetch(createPowerFixtureFetch({ body: null }));
    const nullRun = await createRun();
    const nullBody = (await (await getPowerContext(nullRun.runId)).json()) as GetPowerContextResponse;
    expect(nullBody.power.status).toBe('provider_error');
    expect(['power_http_error', 'power_malformed_payload']).toContain(nullBody.power.error?.code);

    await clearPowerTables();
    installPowerHttpFetch(
      createPowerFixtureFetch({
        body: {
          ...fixturePowerDailyOk(),
          properties: { parameter: { T2M: {}, RH2M: {}, WS2M: {}, PRECTOTCORR: {} } },
        },
      }),
    );
    const emptySeriesRun = await createRun();
    const emptySeries = (await (
      await getPowerContext(emptySeriesRun.runId)
    ).json()) as GetPowerContextResponse;
    expect(emptySeries.power.status).toBe('absent');
    expect(emptySeries.power.error?.code).toBe('power_no_usable_values');
    expect(emptySeries.power.series.every((day) =>
      day.readings.every((reading) => reading.validity !== 'valid'),
    )).toBe(true);
  });

  it('rechaza metadata incompatible (time_standard / units) sin relabelarla', async () => {
    installPowerHttpFetch(
      createPowerFixtureFetch({
        body: {
          ...fixturePowerDailyOk(),
          header: {
            ...fixturePowerDailyOk().header,
            time_standard: 'BOGUS',
          },
        },
      }),
    );
    const bogusTime = (await (
      await getPowerContext((await createRun()).runId)
    ).json()) as GetPowerContextResponse;
    expect(bogusTime.power.status).toBe('provider_error');
    expect(bogusTime.power.error?.code).toBe('power_incompatible_metadata');
    expect(bogusTime.power.series).toEqual([]);

    await clearPowerTables();
    installPowerHttpFetch(
      createPowerFixtureFetch({
        body: {
          ...fixturePowerDailyOk(),
          parameters: {
            T2M: { units: 'K', longname: 'Temperature at 2 Meters' },
            RH2M: { units: '%', longname: 'Relative Humidity at 2 Meters' },
            WS2M: { units: 'm/s', longname: 'Wind Speed at 2 Meters' },
            PRECTOTCORR: { units: 'mm/day', longname: 'Precipitation Corrected' },
          },
        },
      }),
    );
    const kelvin = (await (
      await getPowerContext((await createRun()).runId)
    ).json()) as GetPowerContextResponse;
    expect(kelvin.power.status).toBe('provider_error');
    expect(kelvin.power.error?.code).toBe('power_incompatible_metadata');
    expect(kelvin.power.series).toEqual([]);
  });

  it('expone HTTP 429 como rate_limited sin inventar serie', async () => {
    installPowerHttpFetch(createPowerFixtureFetch({ status: 429 }));

    const created = await createRun();
    const body = (await (await getPowerContext(created.runId)).json()) as GetPowerContextResponse;

    expect(body.power.status).toBe('rate_limited');
    expect(body.power.series).toEqual([]);
    expect(body.power.error?.code).toBe('power_rate_limited');
    expect(body.power.provenance).toBe('external_power');
  });

  it('expone fallos del proveedor como error, no como valores sintéticos', async () => {
    installPowerHttpFetch(createPowerFixtureFetch({ status: 503 }));

    const created = await createRun();
    const body = (await (await getPowerContext(created.runId)).json()) as GetPowerContextResponse;

    expect(body.power.status).toBe('unavailable');
    expect(body.power.series).toEqual([]);
    expect(body.power.error?.code).toBe('power_http_error');
  });

  it('reutiliza el mismo contexto POWER para la misma zona/período entre ejecuciones', async () => {
    let powerHits = 0;
    installPowerHttpFetch(async (input, init) => {
      if (String(input).includes('power.larc.nasa.gov')) {
        powerHits += 1;
      }
      return createPowerFixtureFetch()(input, init);
    });

    const first = await createRun();
    const firstPower = (await (await getPowerContext(first.runId)).json()) as GetPowerContextResponse;

    const second = await createRun();
    const secondPower = (await (
      await getPowerContext(second.runId)
    ).json()) as GetPowerContextResponse;

    expect(powerHits).toBe(1);
    expect(firstPower.power.contextId).toBe(secondPower.power.contextId);
    expect(first.runId).not.toBe(second.runId);

    const db = createDb(env.DB);
    const cacheKey = buildCacheKey({
      latitude: first.scenario.zone.latitude,
      longitude: first.scenario.zone.longitude,
      startDate: first.scenario.period.startDate,
      endDate: first.scenario.period.endDate,
      timeStandard: POWER_TIME_STANDARD,
      community: POWER_COMMUNITY,
      parameters: POWER_PARAMETER_KEYS,
    });
    const cached = await findReusableReadyPowerContext(db, cacheKey);
    expect(cached?.id).toBe(firstPower.power.contextId);

    const linkFirst = await findPowerContextForRun(db, first.runId);
    const linkSecond = await findPowerContextForRun(db, second.runId);
    expect(linkFirst?.id).toBe(linkSecond?.id);
  });

  it('conserva el snapshot fallido de una ejecución al reintentar en otra', async () => {
    installPowerHttpFetch(createPowerFixtureFetch({ status: 429 }));
    const first = await createRun();
    const firstPower = (await (await getPowerContext(first.runId)).json()) as GetPowerContextResponse;
    expect(firstPower.power.status).toBe('rate_limited');
    expect(firstPower.power.series).toEqual([]);

    installPowerHttpFetch(createPowerFixtureFetch());
    const second = await createRun();
    const secondPower = (await (
      await getPowerContext(second.runId)
    ).json()) as GetPowerContextResponse;
    expect(secondPower.power.status).toBe('ready');
    expect(secondPower.power.contextId).not.toBe(firstPower.power.contextId);

    const firstAgain = (await (await getPowerContext(first.runId)).json()) as GetPowerContextResponse;
    expect(firstAgain.power.contextId).toBe(firstPower.power.contextId);
    expect(firstAgain.power.status).toBe('rate_limited');
    expect(firstAgain.power.queriedAt).toBe(firstPower.power.queriedAt);
    expect(firstAgain.power.series).toEqual([]);
  });

  it('queda accesible también vía available-context', async () => {
    const created = await createRun();
    await getPowerContext(created.runId);

    const contextResponse = await exports.default.fetch(
      new Request(`https://example.com/runs/${encodeURIComponent(created.runId)}/available-context`, {
        headers: { Origin: origin },
      }),
    );
    expect(contextResponse.status).toBe(200);
    const context = (await contextResponse.json()) as MissionAvailableContext;
    expect(context.power).not.toBeNull();
    expect(context.power?.provenance).toBe('external_power');
    expect(context.power?.status).toBe('ready');
    expect(context.power?.series.length).toBeGreaterThan(0);
  });

  it('responde 404 si la ejecución no existe', async () => {
    const response = await getPowerContext('00000000-0000-4000-8000-000000000000');
    expect(response.status).toBe(404);
    const body = (await response.json()) as { code?: string };
    expect(body.code).toBe('run_not_found');
  });

  it('contexto completamente ausente (sin vínculo ni datos) no se acepta como válido', async () => {
    const created = await createRun();
    const db = createDb(env.DB);
    // Tras crear la ejecución, aún no hay contexto POWER asociado.
    expect(await findPowerContextForRun(db, created.runId)).toBeUndefined();

    // Respuesta sin estructura usable → error/absent, nunca ready.
    installPowerHttpFetch(createPowerFixtureFetch({ body: {} }));
    const body = (await (
      await getPowerContext(created.runId)
    ).json()) as GetPowerContextResponse;
    expect(body.power.status).not.toBe('ready');
    expect(['absent', 'provider_error']).toContain(body.power.status);
    expect(body.power.error?.code).toBeTruthy();
    expect(body.power.series).toEqual([]);

    const contextResponse = await exports.default.fetch(
      new Request(
        `https://example.com/runs/${encodeURIComponent(created.runId)}/available-context`,
        { headers: { Origin: origin } },
      ),
    );
    const context = (await contextResponse.json()) as MissionAvailableContext;
    expect(context.power).not.toBeNull();
    expect(context.power?.status).not.toBe('ready');
  });
});

describe('Validación endurecida POWER (valores / metadata)', () => {
  it('marca fill −999 como missing y no como valid', async () => {
    installPowerHttpFetch(createPowerFixtureFetch({ includeMissingDay: true }));
    const body = (await (
      await getPowerContext((await createRun()).runId)
    ).json()) as GetPowerContextResponse;
    expect(body.power.status).toBe('ready');
    const fillDay = body.power.series.find((day) => day.date === '2025-12-08');
    expect(fillDay?.readings.every((r) => r.validity === 'missing' && r.value === null)).toBe(
      true,
    );
  });

  it('valores fuera de rango físico → invalid y sin ready si un parámetro queda vacío', async () => {
    const base = fixturePowerDailyOk();
    const t2mOutOfRange: Record<string, number> = {};
    for (const key of Object.keys(base.properties!.parameter!.T2M!)) {
      t2mOutOfRange[key] = 999;
    }
    installPowerHttpFetch(
      createPowerFixtureFetch({
        body: {
          ...base,
          properties: {
            parameter: {
              ...base.properties!.parameter,
              T2M: t2mOutOfRange,
            },
          },
        },
      }),
    );
    const body = (await (
      await getPowerContext((await createRun()).runId)
    ).json()) as GetPowerContextResponse;
    expect(body.power.status).toBe('absent');
    expect(body.power.error?.code).toBe('power_missing_parameters');
    expect(body.power.error?.message).toMatch(/T2M/);
    const invalids = body.power.series.flatMap((day) =>
      day.readings.filter((r) => r.key === 'T2M'),
    );
    expect(invalids.every((r) => r.validity === 'invalid' && r.value === null)).toBe(true);
  });

  it('parámetro faltante en el payload → absent (power_missing_parameters)', async () => {
    const base = fixturePowerDailyOk();
    const { PRECTOTCORR: _omit, ...rest } = base.properties!.parameter!;
    void _omit;
    installPowerHttpFetch(
      createPowerFixtureFetch({
        body: {
          ...base,
          properties: { parameter: rest },
        },
      }),
    );
    const body = (await (
      await getPowerContext((await createRun()).runId)
    ).json()) as GetPowerContextResponse;
    expect(body.power.status).toBe('absent');
    expect(body.power.error?.code).toBe('power_missing_parameters');
    expect(body.power.error?.message).toMatch(/PRECTOTCORR/);
    expect(body.power.status).not.toBe('ready');
  });

  it('header ausente → provider_error (metadata faltante)', async () => {
    const base = fixturePowerDailyOk();
    const { header: _h, ...withoutHeader } = base;
    void _h;
    installPowerHttpFetch(createPowerFixtureFetch({ body: withoutHeader }));
    const body = (await (
      await getPowerContext((await createRun()).runId)
    ).json()) as GetPowerContextResponse;
    expect(body.power.status).toBe('provider_error');
    expect(body.power.error?.code).toBe('power_malformed_payload');
  });

  it('metadata temporal inconsistente → provider_error', async () => {
    installPowerHttpFetch(
      createPowerFixtureFetch({
        body: {
          ...fixturePowerDailyOk(),
          header: {
            ...fixturePowerDailyOk().header,
            start: '20240101',
            end: '20240131',
          },
        },
      }),
    );
    const body = (await (
      await getPowerContext((await createRun()).runId)
    ).json()) as GetPowerContextResponse;
    expect(body.power.status).toBe('provider_error');
    expect(body.power.error?.code).toBe('power_incompatible_metadata');
    expect(body.power.error?.message).toMatch(/header\.end|período/i);
  });

  it('respuesta sin ningún valor usable (todo fill) → absent, nunca ready', async () => {
    const base = fixturePowerDailyOk();
    const filled: Record<string, number> = {};
    for (const key of Object.keys(base.properties!.parameter!.T2M!)) {
      filled[key] = -999;
    }
    installPowerHttpFetch(
      createPowerFixtureFetch({
        body: {
          ...base,
          properties: {
            parameter: {
              T2M: { ...filled },
              RH2M: { ...filled },
              WS2M: { ...filled },
              PRECTOTCORR: { ...filled },
            },
          },
        },
      }),
    );
    const body = (await (
      await getPowerContext((await createRun()).runId)
    ).json()) as GetPowerContextResponse;
    expect(body.power.status).toBe('absent');
    expect(body.power.error?.code).toBe('power_no_usable_values');
    expect(body.power.status).not.toBe('ready');
  });

  it('objeto vacío {} → error explícito, nunca ready', async () => {
    installPowerHttpFetch(createPowerFixtureFetch({ body: {} }));
    const body = (await (
      await getPowerContext((await createRun()).runId)
    ).json()) as GetPowerContextResponse;
    expect(body.power.status).toBe('provider_error');
    expect(body.power.error?.code).toBe('power_malformed_payload');
    expect(body.power.series).toEqual([]);
  });
});

describe('Integración acotada NASA POWER (proveedor real)', () => {
  it('obtiene una respuesta JSON usable del endpoint Daily Point', async () => {
    await clearPowerTables();
    // Sustituye el mock por el fetch nativo sólo en esta comprobación acotada.
    installPowerHttpFetch(null);

    const created = await createRun();
    const response = await getPowerContext(created.runId);
    expect(response.status).toBe(200);

    const body = (await response.json()) as GetPowerContextResponse;
    expect(body.power.provenance).toBe('external_power');
    expect(body.power.requestUrl).toContain('power.larc.nasa.gov');

    // Nunca acreditar ready si el contexto está ausente, vacío o degradado.
    if (body.power.status !== 'ready') {
      throw new Error(
        `Integración POWER no disponible (${body.power.status}): ${body.power.error?.message ?? 'sin detalle'}. No se acredita la conexión real.`,
      );
    }
    expect(body.power.status).not.toBe('absent');
    expect(body.power.series.length).toBe(15);
    expect(body.power.parameters.length).toBe(4);
    expect(body.power.apiVersion).toBeTruthy();
    expect(body.power.error).toBeNull();
    expect(['LST', 'UTC']).toContain(body.power.timeStandard);

    for (const key of POWER_PARAMETER_KEYS) {
      const validForParam = body.power.series.flatMap((day) =>
        day.readings.filter((reading) => reading.key === key && reading.validity === 'valid'),
      );
      expect(
        validForParam.length,
        `Parámetro ${key} sin lecturas validas en integración real`,
      ).toBeGreaterThan(0);
      expect(
        validForParam.every(
          (reading) => typeof reading.value === 'number' && Number.isFinite(reading.value),
        ),
      ).toBe(true);
    }
    expect(fixturePowerDailyOk().header?.api?.version).toBeTruthy();
  }, 30_000);
});
