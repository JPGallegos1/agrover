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
import { useMemo, useState } from 'react';
import Map, { Layer, Marker, NavigationControl, Source } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';

import { noticeDisplayCode } from '../lib/display-codes';
import { FIELD_COPY } from '../lib/field-copy';
import { buildPlotBoundary } from '../lib/plot';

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

const ROVER_COLORS: Record<string, string> = {
  'tatu-01': '#2F6B2C',
  'tatu-02': '#1D4ED8',
};

function colorForRover(roverId: string, index: number): string {
  return ROVER_COLORS[roverId] ?? (index % 2 === 0 ? '#2F6B2C' : '#1D4ED8');
}

interface MissionMapProps {
  observations: MissionObservation[];
  notices?: MissionNotice[];
  link?: MissionLinkState | null;
  zoneCenter: GeoPosition;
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
}: MissionMapProps) {
  const [showTrack, setShowTrack] = useState(true);
  const [showFindings, setShowFindings] = useState(true);
  const [showClimate, setShowClimate] = useState(false);
  const linkDisconnected = link?.status === 'disconnected';

  const plot = useMemo(() => buildPlotBoundary(zoneCenter), [zoneCenter]);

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
    <div className="mission-map" aria-label="Mapa satelital del lote">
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

      <div className="map-canvas">
        <Map
          initialViewState={{
            longitude: zoneCenter.longitude,
            latitude: zoneCenter.latitude,
            zoom: 15.2,
          }}
          mapLib={maplibregl}
          workerUrl={maplibreWorkerUrl}
          mapStyle={ESRI_IMAGERY_STYLE}
          style={{ width: '100%', height: '100%' }}
          attributionControl={{ compact: true }}
          cooperativeGestures
        >
          <NavigationControl position="top-right" showCompass={false} />

          <Source id="plot-boundary" type="geojson" data={plot}>
            <Layer
              id="plot-fill"
              type="fill"
              paint={{
                'fill-color': '#2F6B2C',
                'fill-opacity': 0.12,
              }}
            />
            <Layer
              id="plot-line"
              type="line"
              paint={{
                'line-color': '#F7F7F5',
                'line-width': 2.5,
                'line-opacity': 0.95,
              }}
            />
          </Source>

          {showTrack && trackFeatures.features.length > 0 && (
            <Source id="rover-tracks" type="geojson" data={trackFeatures}>
              <Layer
                id="rover-tracks-line"
                type="line"
                paint={{
                  'line-color': ['get', 'color'],
                  'line-width': 3.5,
                  'line-opacity': 0.92,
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
                  'circle-opacity': 0.2,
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
              anchor="center"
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
                <span className="map-rover-dot" />
                <span className="map-rover-label">{tip.label}</span>
              </div>
            </Marker>
          ))}
        </Map>
      </div>

      <p className="map-caption meta">
        {FIELD_COPY.confirmedOnly}. Atribución: {FIELD_COPY.mapAttribution}.
        {linkDisconnected ? ` ${FIELD_COPY.lastKnown} marcada con halo.` : null}
      </p>
    </div>
  );
}
