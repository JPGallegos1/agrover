import type {
  GeoPosition,
  MissionLinkState,
  MissionNotice,
  MissionObservation,
} from '@agrover/contracts';
import type { Feature, FeatureCollection } from 'geojson';
import * as maplibregl from 'maplibre-gl';
import { setWorkerUrl } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Map, {
  Layer,
  Marker,
  NavigationControl,
  Source,
  type MapRef,
} from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';

import { noticeDisplayCode } from '../lib/display-codes';
import { FIELD_COPY } from '../lib/field-copy';
import { buildPlotBoundary, plotBounds } from '../lib/plot';

// MapLibre v6 + Vite: el worker no se resuelve solo desde import.meta.url.
setWorkerUrl(maplibreWorkerUrl);

const ESRI_IMAGERY_STYLE = {
  version: 8 as const,
  name: 'Esri World Imagery',
  sources: {
    esri: {
      type: 'raster' as const,
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: FIELD_COPY.mapAttribution,
      maxzoom: 19,
    },
  },
  layers: [
    {
      id: 'esri-world-imagery',
      type: 'raster' as const,
      source: 'esri',
    },
  ],
};

/** Colores de alto contraste sobre satelital (campo verde/marrón). */
const ROVER_COLORS: Record<string, string> = {
  'tatu-01': '#FDE047',
  'tatu-02': '#38BDF8',
};

function colorForRover(roverId: string, index: number): string {
  return ROVER_COLORS[roverId] ?? (index % 2 === 0 ? '#FDE047' : '#38BDF8');
}

/** Etiqueta compacta única en el mapa (evita solapes tipo "T.A. T.A.T.U.-02"). */
function mapRoverBadge(label: string, roverId: string): string {
  const fromLabel = label.match(/(\d+)\s*$/);
  if (fromLabel?.[1]) {
    return `T${fromLabel[1].padStart(2, '0')}`;
  }
  const fromId = roverId.match(/(\d+)\s*$/);
  if (fromId?.[1]) {
    return `T${fromId[1].padStart(2, '0')}`;
  }
  return label;
}

interface MissionMapProps {
  observations: MissionObservation[];
  notices?: MissionNotice[];
  link?: MissionLinkState | null;
  zoneCenter: GeoPosition;
  /** Compacto para la grilla bento del resumen. */
  embedded?: boolean;
  /** Contenido flotante sobre el canvas (ficha del lote). */
  overlay?: ReactNode;
  hideCaption?: boolean;
}

/**
 * Mapa satelital del recorrido confirmado (MapLibre + Esri World Imagery).
 * Solo muestra posiciones ya recibidas por la plataforma.
 */
export function MissionMap({
  observations,
  notices = [],
  link = null,
  zoneCenter,
  embedded = false,
  overlay = null,
  hideCaption = false,
}: MissionMapProps) {
  const mapRef = useRef<MapRef>(null);
  const [showTrack, setShowTrack] = useState(true);
  const [showFindings, setShowFindings] = useState(true);
  const [showClimate, setShowClimate] = useState(false);
  const linkDisconnected = link?.status === 'disconnected';
  const bounds = useMemo(() => plotBounds(zoneCenter), [zoneCenter]);

  const plot = useMemo(() => buildPlotBoundary(zoneCenter), [zoneCenter]);

  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map) {
      return;
    }
    map.fitBounds(bounds, { padding: 28, duration: 0, maxZoom: 17.8 });
  }, [bounds]);

  const byRover = useMemo(() => {
    const groups = new globalThis.Map<string, MissionObservation[]>();
    for (const observation of observations) {
      const list = groups.get(observation.roverId) ?? [];
      list.push(observation);
      groups.set(observation.roverId, list);
    }
    for (const list of groups.values()) {
      list.sort((a, b) => a.sequence - b.sequence);
    }
    return groups;
  }, [observations]);

  const trackFeatures = useMemo((): FeatureCollection => {
    const features: Feature[] = [];
    let index = 0;
    for (const [roverId, list] of byRover) {
      if (list.length < 2) {
        index += 1;
        continue;
      }
      features.push({
        type: 'Feature',
        properties: {
          roverId,
          color: colorForRover(roverId, index),
          label: list[0]?.payload.roverLabel ?? roverId,
        },
        geometry: {
          type: 'LineString',
          coordinates: list.map((item) => [
            item.payload.position.longitude,
            item.payload.position.latitude,
          ]),
        },
      });
      index += 1;
    }
    return { type: 'FeatureCollection', features };
  }, [byRover]);

  const tips = useMemo(() => {
    const result: {
      roverId: string;
      label: string;
      badge: string;
      color: string;
      position: GeoPosition;
      lastKnown: boolean;
    }[] = [];
    let index = 0;
    for (const [roverId, list] of byRover) {
      const last = list[list.length - 1];
      if (!last) {
        index += 1;
        continue;
      }
      result.push({
        roverId,
        label: last.payload.roverLabel,
        badge: mapRoverBadge(last.payload.roverLabel, roverId),
        color: colorForRover(roverId, index),
        position: last.payload.position,
        lastKnown: linkDisconnected,
      });
      index += 1;
    }
    if (result.length === 0 && linkDisconnected) {
      for (const known of link?.lastKnownByRover ?? []) {
        result.push({
          roverId: known.roverId,
          label: known.roverLabel,
          badge: mapRoverBadge(known.roverLabel, known.roverId),
          color: colorForRover(known.roverId, result.length),
          position: known.position,
          lastKnown: true,
        });
      }
    }
    return result;
  }, [byRover, linkDisconnected, link]);

  const findingFeatures = useMemo((): FeatureCollection => {
    return {
      type: 'FeatureCollection',
      features: notices.map((notice) => ({
        type: 'Feature',
        properties: {
          id: notice.noticeId,
          code: noticeDisplayCode(notice.noticeId, notice.recipient),
          title: notice.title,
          kind: notice.kind,
        },
        geometry: {
          type: 'Point',
          coordinates: [notice.position.longitude, notice.position.latitude],
        },
      })),
    };
  }, [notices]);

  const climatePoint = useMemo(
    (): FeatureCollection => ({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { label: FIELD_COPY.climateNote },
          geometry: {
            type: 'Point',
            coordinates: [zoneCenter.longitude, zoneCenter.latitude],
          },
        },
      ],
    }),
    [zoneCenter],
  );

  return (
    <div
      className={`mission-map${embedded ? ' is-embedded' : ''}`}
      aria-label="Mapa satelital del lote"
    >
      <div className="map-layer-toggles" role="group" aria-label="Capas del mapa">
        <label className="map-layer-toggle">
          <input
            type="checkbox"
            checked={showTrack}
            onChange={(event) => setShowTrack(event.target.checked)}
          />
          {FIELD_COPY.layerTrack}
        </label>
        <label className="map-layer-toggle">
          <input
            type="checkbox"
            checked={showFindings}
            onChange={(event) => setShowFindings(event.target.checked)}
          />
          {FIELD_COPY.layerFindings}
        </label>
        <label className="map-layer-toggle">
          <input
            type="checkbox"
            checked={showClimate}
            onChange={(event) => setShowClimate(event.target.checked)}
          />
          {FIELD_COPY.layerClimate}
        </label>
      </div>

      <div className="map-legend" aria-label="Leyenda de recorridos">
        <span className="map-legend-item">
          <span className="map-legend-swatch" style={{ background: '#FDE047' }} />
          T.A.T.U.-01
        </span>
        <span className="map-legend-item">
          <span className="map-legend-swatch" style={{ background: '#38BDF8' }} />
          T.A.T.U.-02
        </span>
      </div>

      <div className="map-canvas-wrap">
        <div className="map-canvas">
          <Map
            ref={mapRef}
            initialViewState={{
              longitude: zoneCenter.longitude,
              latitude: zoneCenter.latitude,
              zoom: 16.6,
            }}
            mapLib={maplibregl}
            workerUrl={maplibreWorkerUrl}
            mapStyle={ESRI_IMAGERY_STYLE}
            style={{ width: '100%', height: '100%' }}
            attributionControl={{ compact: true }}
            cooperativeGestures
            onLoad={() => {
              mapRef.current?.getMap().fitBounds(bounds, {
                padding: embedded ? 36 : 28,
                duration: 0,
                maxZoom: 17.8,
              });
            }}
          >
          <NavigationControl position="top-right" showCompass={false} />

          <Source id="plot-boundary" type="geojson" data={plot}>
            <Layer
              id="plot-fill"
              type="fill"
              paint={{
                'fill-color': '#FDE047',
                'fill-opacity': 0.08,
              }}
            />
            <Layer
              id="plot-line"
              type="line"
              paint={{
                'line-color': '#FFFFFF',
                'line-width': 3,
                'line-opacity': 0.95,
              }}
            />
          </Source>

          {showTrack && trackFeatures.features.length > 0 && (
            <Source id="rover-tracks" type="geojson" data={trackFeatures}>
              <Layer
                id="rover-tracks-casing"
                type="line"
                layout={{
                  'line-cap': 'round',
                  'line-join': 'round',
                }}
                paint={{
                  'line-color': '#0B1220',
                  'line-width': 10,
                  'line-opacity': 0.6,
                }}
              />
              <Layer
                id="rover-tracks-line"
                type="line"
                layout={{
                  'line-cap': 'round',
                  'line-join': 'round',
                }}
                paint={{
                  'line-color': ['get', 'color'],
                  'line-width': 6,
                  'line-opacity': 0.98,
                }}
              />
            </Source>
          )}

          {showFindings && findingFeatures.features.length > 0 && (
            <Source id="findings" type="geojson" data={findingFeatures}>
              <Layer
                id="findings-halo"
                type="circle"
                paint={{
                  'circle-radius': 14,
                  'circle-color': '#B91C1C',
                  'circle-opacity': 0.25,
                }}
              />
              <Layer
                id="findings-point"
                type="circle"
                paint={{
                  'circle-radius': 7,
                  'circle-color': '#B91C1C',
                  'circle-stroke-width': 2,
                  'circle-stroke-color': '#FFFFFF',
                }}
              />
            </Source>
          )}

          {showClimate && (
            <Source id="climate-point" type="geojson" data={climatePoint}>
              <Layer
                id="climate-halo"
                type="circle"
                paint={{
                  'circle-radius': 28,
                  'circle-color': '#D97706',
                  'circle-opacity': 0.18,
                }}
              />
              <Layer
                id="climate-core"
                type="circle"
                paint={{
                  'circle-radius': 6,
                  'circle-color': '#D97706',
                  'circle-stroke-color': '#FFFFFF',
                  'circle-stroke-width': 2,
                }}
              />
            </Source>
          )}

          {tips.map((tip) => (
            <Marker
              key={tip.roverId}
              longitude={tip.position.longitude}
              latitude={tip.position.latitude}
              anchor="bottom"
              style={{ background: 'transparent', border: 'none' }}
            >
              <div
                className={`map-rover-marker${tip.lastKnown ? ' is-last-known' : ''}`}
                style={{ ['--rover-color' as string]: tip.color }}
                title={
                  tip.lastKnown
                    ? `${tip.label} · ${FIELD_COPY.lastKnown}`
                    : tip.label
                }
              >
                <span className="map-rover-dot" aria-hidden />
                <span className="map-rover-label">{tip.badge}</span>
              </div>
            </Marker>
          ))}
          </Map>
        </div>
        {overlay ? <div className="map-overlay">{overlay}</div> : null}
      </div>

      {!hideCaption ? (
        <p className="map-caption meta">
          {FIELD_COPY.confirmedOnly}. Atribución: {FIELD_COPY.mapAttribution}.
          {linkDisconnected ? ` ${FIELD_COPY.lastKnown} marcada con halo.` : null}
        </p>
      ) : null}
    </div>
  );
}
