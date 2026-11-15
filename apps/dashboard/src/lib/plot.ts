import type { Feature, Polygon } from 'geojson';
import type { GeoPosition } from '@agrover/contracts';

/**
 * Nombre de lote mostrado en la UI operativa.
 * Editable aquí sin tocar el escenario canónico de la API.
 */
export const LOTE_DISPLAY_NAME = 'Lote Los Ceibos, Timbúes (Santa Fe)';

export const LOTE_CROP = 'Soja';
export const LOTE_GROWTH_STAGE = 'Vegetativo';
export const LOTE_CAMPAIGN = '2025/26';

/** Desplazamiento aproximado (~220 m) para el polígono ilustrativo del lote. */
const PLOT_HALF_SPAN = 0.002;

/**
 * Límite del lote centrado en las coordenadas actuales del escenario (Santa Fe).
 * Es un polígono de presentación; no sustituye un catastro real.
 */
export function buildPlotBoundary(center: GeoPosition): Feature<Polygon> {
  const { latitude, longitude } = center;
  const ring: [number, number][] = [
    [longitude - PLOT_HALF_SPAN, latitude - PLOT_HALF_SPAN * 0.7],
    [longitude + PLOT_HALF_SPAN * 0.9, latitude - PLOT_HALF_SPAN * 0.85],
    [longitude + PLOT_HALF_SPAN, latitude + PLOT_HALF_SPAN * 0.75],
    [longitude - PLOT_HALF_SPAN * 0.85, latitude + PLOT_HALF_SPAN],
    [longitude - PLOT_HALF_SPAN, latitude - PLOT_HALF_SPAN * 0.7],
  ];
  return {
    type: 'Feature',
    properties: { name: LOTE_DISPLAY_NAME },
    geometry: {
      type: 'Polygon',
      coordinates: [ring],
    },
  };
}
