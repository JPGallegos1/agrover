import type { PowerParameterDescriptor, PowerParameterKey } from '@agrover/contracts';

/** Endpoint público Daily Point (sin credenciales; ADR-0009 / research). */
export const POWER_DAILY_POINT_BASE =
  'https://power.larc.nasa.gov/api/temporal/daily/point';

export const POWER_COMMUNITY = 'AG' as const;

/** Estándar temporal explícito para cruzar con la demo (research P5). */
export const POWER_TIME_STANDARD = 'UTC' as const;

/** Fill value documentado por POWER; no se presenta como cero. */
export const POWER_FILL_VALUE = -999;

export const POWER_PARAMETERS: readonly PowerParameterDescriptor[] = [
  { key: 'T2M', label: 'Temperatura a 2 m', unit: '°C' },
  { key: 'RH2M', label: 'Humedad relativa a 2 m', unit: '%' },
  { key: 'WS2M', label: 'Velocidad del viento a 2 m', unit: 'm/s' },
  { key: 'PRECTOTCORR', label: 'Precipitación corregida', unit: 'mm/day' },
] as const;

export const POWER_PARAMETER_KEYS: readonly PowerParameterKey[] = POWER_PARAMETERS.map(
  (item) => item.key,
);

/**
 * Escala nativa meteorológica POWER (MERRA-2 / GEOS-IT).
 * Orientativa a ~33° S ≈ 56 × 58 km; no es una estación del lote.
 */
export const POWER_SPATIAL_SCALE =
  'Celda regional MERRA-2/GEOS-IT (~0,5° lat × 0,625° lon; ~56 × 58 km a 33° S). Promedio de celda, no estación del lote.';

export const POWER_PRESENTATION_NOTE =
  'Antecedente meteorológico regional real de NASA POWER para la zona y el período del escenario. No es una medición del T.A.T.U., ni un pronóstico local, ni un diagnóstico de plaga o umbral de alerta agronómica.';

export const POWER_PROVIDER_NAME = 'NASA POWER Daily API';
