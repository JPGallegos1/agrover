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

/** Semieje aprox. del polígono (~150–180 m); encaja el recorrido demo. */
const PLOT_HALF_SPAN = 0.00135;

/**
 * Límite del lote centrado en las coordenadas del escenario (Timbúes, Santa Fe).
 * Es un polígono de presentación; no sustituye un catastro real.
 */
export function buildPlotBoundary(center: GeoPosition): Feature<Polygon> {
  const { latitude, longitude } = center;
  const ring: [number, number][] = [
    [longitude - PLOT_HALF_SPAN, latitude - PLOT_HALF_SPAN * 0.7],
    [longitude + PLOT_HALF_SPAN * 0.95, latitude - PLOT_HALF_SPAN * 0.8],
    [longitude + PLOT_HALF_SPAN, latitude + PLOT_HALF_SPAN * 0.75],
    [longitude - PLOT_HALF_SPAN * 0.9, latitude + PLOT_HALF_SPAN],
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

/** Bounds WGS84 del polígono para encuadrar el mapa. */
export function plotBounds(center: GeoPosition): [[number, number], [number, number]] {
  const ring = buildPlotBoundary(center).geometry.coordinates[0] ?? [];
  let minLon = center.longitude;
  let maxLon = center.longitude;
  let minLat = center.latitude;
  let maxLat = center.latitude;
  for (const point of ring) {
    const [lon, lat] = point;
    if (lon == null || lat == null) continue;
    minLon = Math.min(minLon, lon);
    maxLon = Math.max(maxLon, lon);
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
  }
  return [
    [minLon, minLat],
    [maxLon, maxLat],
  ];
}
