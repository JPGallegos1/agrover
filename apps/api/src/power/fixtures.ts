import type { PowerDailyApiJson } from './client';
import { POWER_FILL_VALUE } from './constants';

/** Respuesta diaria controlada alineada al período demo (2025-12-01 → 2025-12-15). */
export function fixturePowerDailyOk(args?: {
  /** Día con fill −999 explícito (cobertura parcial marcada como faltante). */
  missingDateKey?: string;
  /** Si true, omite días del body (la reconciliación del período los marca missing). */
  omitFromDateKey?: string;
}): PowerDailyApiJson {
  const days = [
    '20251201',
    '20251202',
    '20251203',
    '20251204',
    '20251205',
    '20251206',
    '20251207',
    '20251208',
    '20251209',
    '20251210',
    '20251211',
    '20251212',
    '20251213',
    '20251214',
    '20251215',
  ];

  const t2m: Record<string, number> = {};
  const rh2m: Record<string, number> = {};
  const ws2m: Record<string, number> = {};
  const prectot: Record<string, number> = {};

  for (const [index, day] of days.entries()) {
    if (args?.omitFromDateKey && day >= args.omitFromDateKey) {
      continue;
    }
    if (args?.missingDateKey && day === args.missingDateKey) {
      t2m[day] = POWER_FILL_VALUE;
      rh2m[day] = POWER_FILL_VALUE;
      ws2m[day] = POWER_FILL_VALUE;
      prectot[day] = POWER_FILL_VALUE;
      continue;
    }
    t2m[day] = 20 + index * 0.5;
    rh2m[day] = 55 + index;
    ws2m[day] = 2 + index * 0.1;
    prectot[day] = index === 3 ? 12.5 : 0;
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
      end: '20251215',
    },
    parameters: {
      T2M: { units: 'C', longname: 'Temperature at 2 Meters' },
      RH2M: { units: '%', longname: 'Relative Humidity at 2 Meters' },
      WS2M: { units: 'm/s', longname: 'Wind Speed at 2 Meters' },
      PRECTOTCORR: { units: 'mm/day', longname: 'Precipitation Corrected' },
    },
    messages: [],
  };
}

/** Fetch controlado que sirve la fixture OK (frontera HTTP de POWER). */
export function createPowerFixtureFetch(options?: {
  includeMissingDay?: boolean;
  omitTrailingDays?: boolean;
  malformedBody?: boolean;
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

    if (options?.malformedBody) {
      return Response.json({}, { status: 200 });
    }

    const body =
      options && 'body' in options
        ? options.body
        : fixturePowerDailyOk({
            missingDateKey: options?.includeMissingDay ? '20251208' : undefined,
            omitFromDateKey: options?.omitTrailingDays ? '20251208' : undefined,
          });
    return Response.json(body, { status: 200 });
  };
}
