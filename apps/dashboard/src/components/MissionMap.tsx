import type { GeoPosition, MissionObservation } from '@agrover/contracts';
import { useEffect, useMemo, useState } from 'react';

interface MissionMapProps {
  observations: MissionObservation[];
  zoneCenter: GeoPosition;
}

interface Point {
  x: number;
  y: number;
  roverId: string;
}

/**
 * Mapa SVG del recorrido confirmado.
 * La animación interpola entre las últimas dos muestras persistidas: no crea registros.
 */
export function MissionMap({ observations, zoneCenter }: MissionMapProps) {
  const byRover = useMemo(() => {
    const map = new Map<string, MissionObservation[]>();
    for (const observation of observations) {
      const list = map.get(observation.roverId) ?? [];
      list.push(observation);
      map.set(observation.roverId, list);
    }
    return map;
  }, [observations]);

  const bounds = useMemo(() => {
    const positions = observations.map((item) => item.payload.position);
    if (positions.length === 0) {
      return {
        minLat: zoneCenter.latitude - 0.001,
        maxLat: zoneCenter.latitude + 0.001,
        minLon: zoneCenter.longitude - 0.001,
        maxLon: zoneCenter.longitude + 0.001,
      };
    }
    const lats = positions.map((p) => p.latitude);
    const lons = positions.map((p) => p.longitude);
    const pad = 0.00025;
    return {
      minLat: Math.min(...lats) - pad,
      maxLat: Math.max(...lats) + pad,
      minLon: Math.min(...lons) - pad,
      maxLon: Math.max(...lons) + pad,
    };
  }, [observations, zoneCenter.latitude, zoneCenter.longitude]);

  const paths = useMemo(() => {
    const project = (position: GeoPosition): { x: number; y: number } => {
      const width = 100;
      const height = 100;
      const x =
        ((position.longitude - bounds.minLon) / Math.max(bounds.maxLon - bounds.minLon, 1e-9)) *
        width;
      const y =
        (1 - (position.latitude - bounds.minLat) / Math.max(bounds.maxLat - bounds.minLat, 1e-9)) *
        height;
      return { x, y };
    };

    const result: { roverId: string; label: string; points: Point[] }[] = [];
    for (const [roverId, list] of byRover) {
      const points = list.map((observation) => {
        const projected = project(observation.payload.position);
        return { ...projected, roverId };
      });
      result.push({
        roverId,
        label: list[0]?.payload.roverLabel ?? roverId,
        points,
      });
    }
    return result;
  }, [byRover, bounds]);

  const [animatedTips, setAnimatedTips] = useState<Record<string, { x: number; y: number }>>({});

  useEffect(() => {
    let frame = 0;
    let start: number | null = null;
    const fromTo: Record<string, { from: Point; to: Point }> = {};

    for (const path of paths) {
      if (path.points.length === 0) {
        continue;
      }
      const to = path.points[path.points.length - 1]!;
      const from = path.points.length > 1 ? path.points[path.points.length - 2]! : to;
      fromTo[path.roverId] = { from, to };
    }

    const tick = (ts: number) => {
      if (start === null) {
        start = ts;
      }
      const t = Math.min(1, (ts - start) / 700);
      const next: Record<string, { x: number; y: number }> = {};
      for (const [roverId, segment] of Object.entries(fromTo)) {
        next[roverId] = {
          x: segment.from.x + (segment.to.x - segment.from.x) * t,
          y: segment.from.y + (segment.to.y - segment.from.y) * t,
        };
      }
      setAnimatedTips(next);
      if (t < 1) {
        frame = requestAnimationFrame(tick);
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [paths]);

  const palette = ['#1f6b3a', '#0b4f8a'];

  return (
    <div className="map-shell" aria-label="Recorrido confirmado de la misión">
      <svg viewBox="0 0 100 100" className="map-svg" role="img">
        <title>Recorrido de T.A.T.U. (muestras persistidas)</title>
        <rect x="0" y="0" width="100" height="100" className="map-bg" />
        {paths.map((path, index) => {
          const d = path.points.map((point, i) => `${i === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
          const tip = animatedTips[path.roverId] ?? path.points[path.points.length - 1];
          const color = palette[index % palette.length];
          return (
            <g key={path.roverId}>
              <path d={d} fill="none" stroke={color} strokeWidth="1.2" strokeLinecap="round" />
              {path.points.map((point, pointIndex) => (
                <circle
                  key={`${path.roverId}-${pointIndex}`}
                  cx={point.x}
                  cy={point.y}
                  r="1.1"
                  fill={color}
                  opacity="0.55"
                />
              ))}
              {tip && (
                <circle cx={tip.x} cy={tip.y} r="2.4" fill={color} className="map-tip">
                  <title>{path.label}</title>
                </circle>
              )}
            </g>
          );
        })}
      </svg>
      <p className="map-caption meta">
        Solo muestra posiciones confirmadas en D1. La animación interpola entre muestras; no genera
        observaciones por fotograma.
      </p>
    </div>
  );
}
