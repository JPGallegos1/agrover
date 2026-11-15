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
  POWER_PARAMETER_KEYS,
  POWER_PARAMETERS,
  POWER_PRESENTATION_NOTE,
  POWER_PROVIDER_NAME,
  POWER_SPATIAL_SCALE,
  POWER_TIME_STANDARD,
} from './constants';

/** Unidades aceptadas por parámetro según comunidad AG / docs POWER. */
const ACCEPTED_UNITS: Record<PowerParameterKey, readonly string[]> = {
  T2M: ['c', '°c', 'degc'],
  RH2M: ['%', 'percent'],
  WS2M: ['m/s', 'm s-1', 'ms-1'],
  PRECTOTCORR: ['mm/day', 'mm day-1', 'mm/d', 'mm'],
};

/**
 * Rangos físicos plausibles (comunidad AG). Fuera de rango → `invalid`, no ready silencioso.
 */
const VALUE_RANGES: Record<PowerParameterKey, { min: number; max: number }> = {
  T2M: { min: -90, max: 60 },
  RH2M: { min: 0, max: 100 },
  WS2M: { min: 0, max: 150 },
  PRECTOTCORR: { min: 0, max: 2000 },
};

function dateKeyToIso(dateKey: string): string {
  if (dateKey.length === 8) {
    return `${dateKey.slice(0, 4)}-${dateKey.slice(4, 6)}-${dateKey.slice(6, 8)}`;
  }
  return dateKey;
}

function isoToDateKey(isoDate: string): string {
  return isoDate.replaceAll('-', '');
}

/** Genera las claves YYYYMMDD inclusivas del período solicitado. */
export function enumeratePeriodDateKeys(period: ScenarioPeriod): string[] {
  const start = Date.parse(`${period.startDate}T00:00:00.000Z`);
  const end = Date.parse(`${period.endDate}T00:00:00.000Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    return [];
  }

  const keys: string[] = [];
  for (let cursor = start; cursor <= end; cursor += 24 * 60 * 60 * 1000) {
    keys.push(new Date(cursor).toISOString().slice(0, 10).replaceAll('-', ''));
  }
  return keys;
}

function isFillValue(raw: number, fillValue: number): boolean {
  return raw === fillValue || raw === POWER_FILL_VALUE || raw === -999;
}

function isInPhysicalRange(key: PowerParameterKey, raw: number): boolean {
  const range = VALUE_RANGES[key];
  return raw >= range.min && raw <= range.max;
}

/**
 * Sólo números finitos distintos del fill y dentro de rango son `valid`.
 * Fill / ausencia → missing; fuera de rango → invalid. Nunca se inventan ceros.
 */
function readingFor(
  key: PowerParameterKey,
  raw: unknown,
  fillValue: number,
): PowerDailyReading {
  const descriptor = POWER_PARAMETERS.find((item) => item.key === key)!;
  if (typeof raw !== 'number' || !Number.isFinite(raw) || isFillValue(raw, fillValue)) {
    return {
      key,
      label: descriptor.label,
      unit: descriptor.unit,
      value: null,
      validity: 'missing',
    };
  }
  if (!isInPhysicalRange(key, raw)) {
    return {
      key,
      label: descriptor.label,
      unit: descriptor.unit,
      value: null,
      validity: 'invalid',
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

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Estructura mínima: objeto con header y properties.parameter donde
 * *todos* los parámetros solicitados existen como mapas de series.
 */
export function isUsablePowerBody(body: unknown): body is PowerDailyApiJson {
  if (!isPlainObject(body)) {
    return false;
  }
  if (!isPlainObject(body.header)) {
    return false;
  }
  const properties = body.properties;
  if (!isPlainObject(properties)) {
    return false;
  }
  const parameter = properties.parameter;
  if (!isPlainObject(parameter)) {
    return false;
  }
  return POWER_PARAMETER_KEYS.every((key) => isPlainObject(parameter[key]));
}

export function findMissingParameterKeys(body: PowerDailyApiJson): PowerParameterKey[] {
  const parameter = body.properties?.parameter;
  if (!isPlainObject(parameter)) {
    return [...POWER_PARAMETER_KEYS];
  }
  return POWER_PARAMETER_KEYS.filter((key) => !isPlainObject(parameter[key]));
}

export function parseDeclaredTimeStandard(raw: unknown): 'LST' | 'UTC' | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const normalized = raw.trim().toUpperCase();
  if (normalized === 'LST' || normalized === 'UTC') {
    return normalized;
  }
  return null;
}

/**
 * Si POWER declara unidades, deben ser compatibles con el descriptor AG.
 * Ausencia total del bloque parameters se tolera; declaración parcial inconsistente no.
 */
export function findIncompatibleParameterUnits(body: PowerDailyApiJson): string | null {
  const declared = body.parameters;
  if (!declared || !isPlainObject(declared)) {
    return null;
  }
  for (const key of POWER_PARAMETER_KEYS) {
    const entry = declared[key];
    if (!isPlainObject(entry) || entry.units === undefined || entry.units === null) {
      continue;
    }
    if (typeof entry.units !== 'string') {
      return `${key} declara units no textual`;
    }
    const normalized = entry.units.trim().toLowerCase();
    const accepted = ACCEPTED_UNITS[key];
    if (!accepted.some((unit) => unit === normalized)) {
      return `${key} declara units="${entry.units}" incompatibles con ${accepted.join('|')}`;
    }
  }
  return null;
}

/** Si header.start/end existen, deben solaparse con el período pedido. */
export function findInconsistentPeriodMetadata(
  body: PowerDailyApiJson,
  period: ScenarioPeriod,
): string | null {
  const header = body.header;
  if (!header) {
    return 'header ausente';
  }
  const startRaw = header.start;
  const endRaw = header.end;
  if (startRaw === undefined && endRaw === undefined) {
    return null;
  }
  const toKey = (value: unknown): string | null => {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(Math.trunc(value));
    }
    if (typeof value === 'string' && /^\d{8}$/.test(value.trim())) {
      return value.trim();
    }
    return null;
  };
  const startKey = toKey(startRaw);
  const endKey = toKey(endRaw);
  if (startRaw !== undefined && startKey === null) {
    return 'header.start ilegible';
  }
  if (endRaw !== undefined && endKey === null) {
    return 'header.end ilegible';
  }
  const requestedStart = isoToDateKey(period.startDate);
  const requestedEnd = isoToDateKey(period.endDate);
  if (startKey && endKey && startKey > endKey) {
    return 'header.start > header.end';
  }
  if (endKey && endKey < requestedStart) {
    return 'header.end anterior al período solicitado';
  }
  if (startKey && startKey > requestedEnd) {
    return 'header.start posterior al período solicitado';
  }
  return null;
}

export function countValidReadings(series: PowerDailyPoint[]): number {
  let count = 0;
  for (const day of series) {
    for (const reading of day.readings) {
      if (reading.validity === 'valid') {
        count += 1;
      }
    }
  }
  return count;
}

/** Parámetros solicitados que no tienen ninguna lectura valid en la serie. */
export function parametersWithoutValidReadings(
  series: PowerDailyPoint[],
): PowerParameterKey[] {
  return POWER_PARAMETER_KEYS.filter((key) => {
    for (const day of series) {
      const reading = day.readings.find((item) => item.key === key);
      if (reading?.validity === 'valid') {
        return false;
      }
    }
    return true;
  });
}

/**
 * Reconciliá la respuesta con el período pedido: cada día del intervalo aparece
 * en la serie; fill (−999), no-números → missing; fuera de rango → invalid.
 */
export function seriesFromPowerBody(
  body: PowerDailyApiJson,
  period: ScenarioPeriod,
): PowerDailyPoint[] {
  const parameter = body.properties?.parameter ?? {};
  const fillRaw = body.header?.fill_value;
  const fillValue =
    typeof fillRaw === 'number' && Number.isFinite(fillRaw) ? fillRaw : POWER_FILL_VALUE;

  return enumeratePeriodDateKeys(period).map((dateKey) => ({
    dateKey,
    date: dateKeyToIso(dateKey),
    readings: POWER_PARAMETERS.map((descriptor) => {
      const series = parameter[descriptor.key];
      const raw = isPlainObject(series) ? series[dateKey] : undefined;
      return readingFor(descriptor.key, raw, fillValue);
    }),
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

function failureContext(args: {
  contextId: string;
  zone: ScenarioZone;
  period: ScenarioPeriod;
  queriedAt: string;
  requestUrl: string | null;
  status: Exclude<PowerContextStatus, 'ready'>;
  code: string;
  message: string;
  series?: PowerDailyPoint[];
}): PowerRegionalContext {
  return baseContext({
    contextId: args.contextId,
    zone: args.zone,
    period: args.period,
    queriedAt: args.queriedAt,
    requestUrl: args.requestUrl,
    status: args.status,
    apiVersion: null,
    sources: [],
    timeStandard: POWER_TIME_STANDARD,
    series: args.series ?? [],
    error: { code: args.code, message: args.message },
  });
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
    const bodyUnknown: unknown = args.outcome.body;
    if (!isUsablePowerBody(bodyUnknown)) {
      const missing = isPlainObject(bodyUnknown)
        ? findMissingParameterKeys(bodyUnknown as PowerDailyApiJson)
        : [...POWER_PARAMETER_KEYS];
      const code =
        missing.length > 0 && missing.length < POWER_PARAMETER_KEYS.length
          ? 'power_missing_parameters'
          : 'power_malformed_payload';
      return failureContext({
        contextId: args.contextId,
        zone: args.zone,
        period: args.period,
        queriedAt,
        requestUrl: args.outcome.requestUrl,
        status: code === 'power_missing_parameters' ? 'absent' : 'provider_error',
        code,
        message:
          code === 'power_missing_parameters'
            ? `NASA POWER omitió parámetros solicitados (${missing.join(', ')}). Sin contexto usable; no se inventan series.`
            : 'NASA POWER respondió HTTP 200 sin estructura usable (header/parámetros). El contexto no está disponible; no se inventan valores.',
      });
    }
    const body = bodyUnknown;

    const timeStandard = parseDeclaredTimeStandard(body.header?.time_standard);
    if (!timeStandard) {
      return failureContext({
        contextId: args.contextId,
        zone: args.zone,
        period: args.period,
        queriedAt,
        requestUrl: args.outcome.requestUrl,
        status: 'provider_error',
        code: 'power_incompatible_metadata',
        message:
          'NASA POWER no declaró un time_standard LST/UTC reconocible. No se atribuye un estándar distinto al recibido.',
      });
    }

    const incompatibleUnits = findIncompatibleParameterUnits(body);
    if (incompatibleUnits) {
      return failureContext({
        contextId: args.contextId,
        zone: args.zone,
        period: args.period,
        queriedAt,
        requestUrl: args.outcome.requestUrl,
        status: 'provider_error',
        code: 'power_incompatible_metadata',
        message: `NASA POWER declaró unidades incompatibles (${incompatibleUnits}). No se convierten ni se presentan como °C/%/m/s/mm/day.`,
      });
    }

    const periodInconsistency = findInconsistentPeriodMetadata(body, args.period);
    if (periodInconsistency) {
      return failureContext({
        contextId: args.contextId,
        zone: args.zone,
        period: args.period,
        queriedAt,
        requestUrl: args.outcome.requestUrl,
        status: 'provider_error',
        code: 'power_incompatible_metadata',
        message: `Metadata temporal inconsistente (${periodInconsistency}). No se acepta como contexto válido.`,
      });
    }

    const sources = Array.isArray(body.header?.sources)
      ? body.header.sources.filter((item): item is string => typeof item === 'string')
      : [];
    const apiVersion =
      typeof body.header?.api?.version === 'string' ? body.header.api.version : null;
    const series = seriesFromPowerBody(body, args.period);

    if (series.length === 0) {
      return failureContext({
        contextId: args.contextId,
        zone: args.zone,
        period: args.period,
        queriedAt,
        requestUrl: args.outcome.requestUrl,
        status: 'absent',
        code: 'power_empty_period',
        message:
          'El período solicitado no pudo reconciliarse. Sin contexto meteorológico usable.',
      });
    }

    const validCount = countValidReadings(series);
    if (validCount === 0) {
      return failureContext({
        contextId: args.contextId,
        zone: args.zone,
        period: args.period,
        queriedAt,
        requestUrl: args.outcome.requestUrl,
        status: 'absent',
        code: 'power_no_usable_values',
        message:
          'NASA POWER no entregó ningún valor numérico usable en el período (fill −999, faltantes o fuera de rango). Estado: sin contexto; no se marca ready.',
        series,
      });
    }

    const paramsWithoutValid = parametersWithoutValidReadings(series);
    if (paramsWithoutValid.length > 0) {
      return failureContext({
        contextId: args.contextId,
        zone: args.zone,
        period: args.period,
        queriedAt,
        requestUrl: args.outcome.requestUrl,
        status: 'absent',
        code: 'power_missing_parameters',
        message: `Parámetros sin ningún valor usable en el período: ${paramsWithoutValid.join(', ')}. Sin contexto completo; no se marca ready.`,
        series,
      });
    }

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
      series,
      error: null,
    });
  }

  if (args.outcome.kind === 'rate_limited') {
    return failureContext({
      contextId: args.contextId,
      zone: args.zone,
      period: args.period,
      queriedAt,
      requestUrl: args.outcome.requestUrl,
      status: 'rate_limited',
      code: 'power_rate_limited',
      message:
        'NASA POWER respondió HTTP 429 (exceso de solicitudes). El contexto no está disponible; no se inventan valores.',
    });
  }

  if (args.outcome.kind === 'network_error') {
    return failureContext({
      contextId: args.contextId,
      zone: args.zone,
      period: args.period,
      queriedAt,
      requestUrl: args.outcome.requestUrl,
      status: 'provider_error',
      code: 'power_network_error',
      message: `No se pudo contactar a NASA POWER: ${args.outcome.message}`,
    });
  }

  return failureContext({
    contextId: args.contextId,
    zone: args.zone,
    period: args.period,
    queriedAt,
    requestUrl: args.outcome.requestUrl,
    status: args.outcome.httpStatus >= 500 ? 'unavailable' : 'provider_error',
    code: 'power_http_error',
    message: `NASA POWER respondió HTTP ${args.outcome.httpStatus}. El contexto no está disponible; no se inventan valores.`,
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

export { isoToDateKey };
