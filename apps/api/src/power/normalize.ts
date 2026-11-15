import type {
  PowerContextStatus,
  PowerDailyPoint,
  PowerDailyReading,
  PowerParameterKey,
  PowerRegionalContext,
  ScenarioPeriod,
  ScenarioZone,
} from '@agrover/contracts';

import type { PowerDailyApiJson, PowerFetchOutcome } from './client';
import {
  POWER_COMMUNITY,
  POWER_FILL_VALUE,
  POWER_PARAMETERS,
  POWER_PRESENTATION_NOTE,
  POWER_PROVIDER_NAME,
  POWER_SPATIAL_SCALE,
  POWER_TIME_STANDARD,
} from './constants';

function dateKeyToIso(dateKey: string): string {
  if (dateKey.length === 8) {
    return `${dateKey.slice(0, 4)}-${dateKey.slice(4, 6)}-${dateKey.slice(6, 8)}`;
  }
  return dateKey;
}

function readingFor(
  key: PowerParameterKey,
  raw: number | undefined,
  fillValue: number,
): PowerDailyReading {
  const descriptor = POWER_PARAMETERS.find((item) => item.key === key)!;
  if (raw === undefined || raw === fillValue || Number.isNaN(raw)) {
    return {
      key,
      label: descriptor.label,
      unit: descriptor.unit,
      value: null,
      validity: 'missing',
    };
  }
  return {
    key,
    label: descriptor.label,
    unit: descriptor.unit,
    value: raw,
    validity: 'valid',
  };
}

export function buildCacheKey(args: {
  latitude: number;
  longitude: number;
  startDate: string;
  endDate: string;
  timeStandard: string;
  community: string;
  parameters: readonly string[];
}): string {
  const params = [...args.parameters].sort().join(',');
  return [
    'power',
    'daily',
    args.community,
    args.timeStandard,
    args.latitude.toFixed(4),
    args.longitude.toFixed(4),
    args.startDate.replaceAll('-', ''),
    args.endDate.replaceAll('-', ''),
    params,
  ].join(':');
}

export function seriesFromPowerBody(body: PowerDailyApiJson): PowerDailyPoint[] {
  const parameter = body.properties?.parameter ?? {};
  const fillValue =
    typeof body.header?.fill_value === 'number' ? body.header.fill_value : POWER_FILL_VALUE;

  const dateKeys = new Set<string>();
  for (const key of POWER_PARAMETERS.map((item) => item.key)) {
    const series = parameter[key];
    if (series) {
      for (const dateKey of Object.keys(series)) {
        dateKeys.add(dateKey);
      }
    }
  }

  return [...dateKeys]
    .sort()
    .map((dateKey) => ({
      dateKey,
      date: dateKeyToIso(dateKey),
      readings: POWER_PARAMETERS.map((descriptor) =>
        readingFor(descriptor.key, parameter[descriptor.key]?.[dateKey], fillValue),
      ),
    }));
}

function baseContext(args: {
  contextId: string;
  zone: ScenarioZone;
  period: ScenarioPeriod;
  queriedAt: string;
  requestUrl: string | null;
  status: PowerContextStatus;
  apiVersion: string | null;
  sources: string[];
  timeStandard: 'LST' | 'UTC';
  series: PowerDailyPoint[];
  error: PowerRegionalContext['error'];
}): PowerRegionalContext {
  return {
    contextId: args.contextId,
    provenance: 'external_power',
    status: args.status,
    provider: POWER_PROVIDER_NAME,
    apiVersion: args.apiVersion,
    sources: args.sources,
    community: POWER_COMMUNITY,
    timeStandard: args.timeStandard,
    spatialScale: POWER_SPATIAL_SCALE,
    zone: {
      label: args.zone.label,
      latitude: args.zone.latitude,
      longitude: args.zone.longitude,
    },
    period: {
      startDate: args.period.startDate,
      endDate: args.period.endDate,
    },
    parameters: POWER_PARAMETERS.map((item) => ({ ...item })),
    series: args.series,
    queriedAt: args.queriedAt,
    requestUrl: args.requestUrl,
    presentationNote: POWER_PRESENTATION_NOTE,
    error: args.error,
  };
}

export function normalizePowerOutcome(args: {
  contextId: string;
  zone: ScenarioZone;
  period: ScenarioPeriod;
  queriedAt: Date;
  outcome: PowerFetchOutcome;
}): PowerRegionalContext {
  const queriedAt = args.queriedAt.toISOString();

  if (args.outcome.kind === 'ok') {
    const body = args.outcome.body;
    const timeStandardRaw = body.header?.time_standard?.toUpperCase();
    const timeStandard: 'LST' | 'UTC' =
      timeStandardRaw === 'LST' ? 'LST' : POWER_TIME_STANDARD;
    const sources = Array.isArray(body.header?.sources)
      ? body.header.sources.filter((item): item is string => typeof item === 'string')
      : [];
    const apiVersion =
      typeof body.header?.api?.version === 'string' ? body.header.api.version : null;

    return baseContext({
      contextId: args.contextId,
      zone: args.zone,
      period: args.period,
      queriedAt,
      requestUrl: args.outcome.requestUrl,
      status: 'ready',
      apiVersion,
      sources,
      timeStandard,
      series: seriesFromPowerBody(body),
      error: null,
    });
  }

  if (args.outcome.kind === 'rate_limited') {
    return baseContext({
      contextId: args.contextId,
      zone: args.zone,
      period: args.period,
      queriedAt,
      requestUrl: args.outcome.requestUrl,
      status: 'rate_limited',
      apiVersion: null,
      sources: [],
      timeStandard: POWER_TIME_STANDARD,
      series: [],
      error: {
        code: 'power_rate_limited',
        message:
          'NASA POWER respondió HTTP 429 (exceso de solicitudes). El contexto no está disponible; no se inventan valores.',
      },
    });
  }

  if (args.outcome.kind === 'network_error') {
    return baseContext({
      contextId: args.contextId,
      zone: args.zone,
      period: args.period,
      queriedAt,
      requestUrl: args.outcome.requestUrl,
      status: 'provider_error',
      apiVersion: null,
      sources: [],
      timeStandard: POWER_TIME_STANDARD,
      series: [],
      error: {
        code: 'power_network_error',
        message: `No se pudo contactar a NASA POWER: ${args.outcome.message}`,
      },
    });
  }

  return baseContext({
    contextId: args.contextId,
    zone: args.zone,
    period: args.period,
    queriedAt,
    requestUrl: args.outcome.requestUrl,
    status: args.outcome.httpStatus >= 500 ? 'unavailable' : 'provider_error',
    apiVersion: null,
    sources: [],
    timeStandard: POWER_TIME_STANDARD,
    series: [],
    error: {
      code: 'power_http_error',
      message: `NASA POWER respondió HTTP ${args.outcome.httpStatus}. El contexto no está disponible; no se inventan valores.`,
    },
  });
}

/** Rehidrata el DTO público desde el snapshot persistido en D1. */
export function powerContextFromPayloadJson(
  contextId: string,
  payloadJson: string,
): PowerRegionalContext {
  const parsed = JSON.parse(payloadJson) as PowerRegionalContext;
  return {
    ...parsed,
    contextId,
    provenance: 'external_power',
    presentationNote: parsed.presentationNote || POWER_PRESENTATION_NOTE,
    spatialScale: parsed.spatialScale || POWER_SPATIAL_SCALE,
    parameters: parsed.parameters?.length
      ? parsed.parameters
      : POWER_PARAMETERS.map((item) => ({ ...item })),
  };
}
