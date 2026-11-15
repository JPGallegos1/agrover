import type { PowerParameterKey, ScenarioPeriod, ScenarioZone } from '@agrover/contracts';

import {
  POWER_COMMUNITY,
  POWER_DAILY_POINT_BASE,
  POWER_PARAMETER_KEYS,
  POWER_TIME_STANDARD,
} from './constants';
import { getPowerHttpFetch } from './http-fetch';

export interface PowerDailyRequest {
  zone: ScenarioZone;
  period: ScenarioPeriod;
  parameters?: readonly PowerParameterKey[];
  timeStandard?: 'LST' | 'UTC';
  community?: 'AG';
}

/** Forma mínima de la respuesta JSON Daily Point que usamos. */
export interface PowerDailyApiJson {
  type?: string;
  geometry?: { type?: string; coordinates?: number[] };
  properties?: {
    parameter?: Record<string, Record<string, number>>;
  };
  header?: {
    title?: string;
    api?: { version?: string; name?: string };
    sources?: string[];
    fill_value?: number;
    time_standard?: string;
    start?: string;
    end?: string;
  };
  parameters?: Record<string, { units?: unknown; longname?: string }>;
  messages?: string[];
}

export type PowerFetchOutcome =
  | {
      kind: 'ok';
      requestUrl: string;
      httpStatus: number;
      body: PowerDailyApiJson;
    }
  | {
      kind: 'rate_limited';
      requestUrl: string;
      httpStatus: 429;
      bodyText: string;
    }
  | {
      kind: 'http_error';
      requestUrl: string;
      httpStatus: number;
      bodyText: string;
    }
  | {
      kind: 'network_error';
      requestUrl: string;
      message: string;
    };

function toPowerDate(isoDate: string): string {
  return isoDate.replaceAll('-', '');
}

export function buildPowerDailyPointUrl(request: PowerDailyRequest): string {
  const parameters = request.parameters ?? POWER_PARAMETER_KEYS;
  const timeStandard = request.timeStandard ?? POWER_TIME_STANDARD;
  const community = request.community ?? POWER_COMMUNITY;
  const url = new URL(POWER_DAILY_POINT_BASE);
  url.searchParams.set('parameters', parameters.join(','));
  url.searchParams.set('community', community);
  url.searchParams.set('longitude', String(request.zone.longitude));
  url.searchParams.set('latitude', String(request.zone.latitude));
  url.searchParams.set('start', toPowerDate(request.period.startDate));
  url.searchParams.set('end', toPowerDate(request.period.endDate));
  url.searchParams.set('format', 'JSON');
  url.searchParams.set('time-standard', timeStandard);
  return url.toString();
}

/**
 * Consulta el endpoint Daily Point de POWER.
 * No requiere credenciales; reutilización y caché viven en la capa de servicio/D1.
 */
export async function fetchPowerDailyPoint(
  request: PowerDailyRequest,
): Promise<PowerFetchOutcome> {
  const requestUrl = buildPowerDailyPointUrl(request);
  const httpFetch = getPowerHttpFetch();

  let response: Response;
  try {
    response = await httpFetch(requestUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error de red al consultar POWER';
    return { kind: 'network_error', requestUrl, message };
  }

  if (response.status === 429) {
    const bodyText = await response.text();
    return { kind: 'rate_limited', requestUrl, httpStatus: 429, bodyText };
  }

  if (!response.ok) {
    const bodyText = await response.text();
    return {
      kind: 'http_error',
      requestUrl,
      httpStatus: response.status,
      bodyText,
    };
  }

  try {
    const parsed: unknown = await response.json();
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        kind: 'http_error',
        requestUrl,
        httpStatus: response.status,
        bodyText: 'Respuesta POWER no es un objeto JSON',
      };
    }
    return {
      kind: 'ok',
      requestUrl,
      httpStatus: response.status,
      body: parsed as PowerDailyApiJson,
    };
  } catch {
    return {
      kind: 'http_error',
      requestUrl,
      httpStatus: response.status,
      bodyText: 'Respuesta POWER no es JSON válido',
    };
  }
}
