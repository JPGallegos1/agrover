import type { PowerDailyApiJson } from './client';
import { POWER_FILL_VALUE } from './constants';

/** Respuesta diaria controlada (histórico completo) para pruebas repetibles. */
export function fixturePowerDailyOk(args?: {
  includeMissingDay?: boolean;
}): PowerDailyApiJson {
  const days = [
    '20251201',
    '20251202',
    '20251203',
    '20251204',
    '20251205',
    '20251206',
    '20251207',
  ];

  const t2m: Record<string, number> = {};
  const rh2m: Record<string, number> = {};
  const ws2m: Record<string, number> = {};
  const prectot: Record<string, number> = {};

  for (const [index, day] of days.entries()) {
    t2m[day] = 20 + index * 0.5;
    rh2m[day] = 55 + index;
    ws2m[day] = 2 + index * 0.1;
    prectot[day] = index === 3 ? 12.5 : 0;
  }

  if (args?.includeMissingDay) {
    const missing = '20251208';
    t2m[missing] = POWER_FILL_VALUE;
    rh2m[missing] = POWER_FILL_VALUE;
    ws2m[missing] = POWER_FILL_VALUE;
    prectot[missing] = POWER_FILL_VALUE;
  }

  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [-60.6505, -32.9442] },
    properties: {
      parameter: {
        T2M: t2m,
        RH2M: rh2m,
        WS2M: ws2m,
        PRECTOTCORR: prectot,
      },
    },
    header: {
      title: 'POWER Daily API',
      api: { version: 'v2.10.3', name: 'Daily' },
      sources: ['MERRA2', 'POWER'],
      fill_value: POWER_FILL_VALUE,
      time_standard: 'UTC',
      start: '20251201',
      end: args?.includeMissingDay ? '20251208' : '20251207',
    },
    messages: [],
  };
}

/** Fetch controlado que sirve la fixture OK (frontera HTTP de POWER). */
export function createPowerFixtureFetch(options?: {
  includeMissingDay?: boolean;
  status?: number;
  body?: unknown;
}): (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> {
  return async (input, init) => {
    const url = String(input);
    if (!url.includes('power.larc.nasa.gov')) {
      return fetch(input, init);
    }

    const status = options?.status ?? 200;
    if (status === 429) {
      return new Response('Too Many Requests', { status: 429 });
    }
    if (status >= 400) {
      return new Response(`POWER error ${status}`, { status });
    }

    const body = options?.body ?? fixturePowerDailyOk({
      includeMissingDay: options?.includeMissingDay,
    });
    return Response.json(body, { status: 200 });
  };
}
