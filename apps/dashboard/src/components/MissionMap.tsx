import type { GeoPosition, MissionObservation } from '@agrover/contracts';
import { useEffect, useMemo, useState } from 'react';

interface MissionMapProps {
  observations: MissionObservation[];
  zoneCenter: GeoPosition;
  moistureDepths: number[];
  depthCm: number | null;
  onDepthChange: (depthCm: number | null) => void;
}

interface Point {
  x: number;
  y: number;
  observation: MissionObservation;
}

const moistureScale = [
  { label: '0–<20', upperBound: 20, color: '#e8f4fb' },
  { label: '20–<30', upperBound: 30, color: '#a1d2eb' },
  { label: '30–<40', upperBound: 40, color: '#508fb6' },
  { label: '40–100', upperBound: 101, color: '#184573' },
];

function validMoisture(observation: MissionObservation, depthCm: number): number | null {
  const reading = observation.payload.measurements.find(
    (item) => item.key === 'soil_moisture' && item.depthCm === depthCm && item.unit === '% vol',
  );
  if (reading?.validity !== 'valid' || reading.value == null) {
    return null;
  }
  return reading.value >= 0 && reading.value <= 100 ? reading.value : null;
}

/**
 * Mapa SVG del recorrido confirmado.
 * La animación interpola entre las últimas dos muestras persistidas: no crea registros.
 */
export function MissionMap({
  observations,
  zoneCenter,
  moistureDepths,
  depthCm,
  onDepthChange,
}: MissionMapProps) {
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
        return { ...projected, observation };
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
  const moisturePoints = useMemo(() => {
    if (depthCm === null) {
      return [];
    }
    return paths.flatMap(({ points }) =>
      points.map((point) => ({ ...point, value: validMoisture(point.observation, depthCm) })),
    );
  }, [depthCm, paths]);
  const validCount = moisturePoints.filter((point) => point.value !== null).length;
  const delayedCount = moisturePoints.filter((point) => point.observation.delayedDelivery).length;

  return (
    <div className="map-shell">
      {moistureDepths.length > 0 ? (
        <div className="button-row map-controls" role="group" aria-label="Capa del mapa">
          <button
            type="button"
            className={`button${depthCm === null ? '' : ' button-secondary'}`}
            aria-pressed={depthCm === null}
            onClick={() => onDepthChange(null)}
          >
            Recorrido
          </button>
          {moistureDepths.map((depth) => (
            <button
              key={depth}
              type="button"
              className={`button${depthCm === depth ? '' : ' button-secondary'}`}
              aria-pressed={depthCm === depth}
              onClick={() => onDepthChange(depth)}
            >
              {depth} cm
            </button>
          ))}
        </div>
      ) : (
        <p className="map-caption meta">Esta ejecución no tiene capas de humedad por profundidad.</p>
      )}
      <div className="map-layout">
        <svg
          viewBox="0 0 100 100"
          className={`map-svg${depthCm === null ? '' : ' map-svg-moisture'}`}
          role="img"
          aria-label={
            depthCm === null
              ? 'Recorrido confirmado de T.A.T.U.'
              : `Humedad del suelo a ${depthCm} cm en el recorrido confirmado`
          }
        >
          {paths.map((path, index) => {
            const d = path.points
              .map((point, i) => `${i === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
              .join(' ');
            const tip = animatedTips[path.roverId] ?? path.points[path.points.length - 1];
            const color = depthCm === null ? palette[index % palette.length] : '#65766a';
            return (
              <g key={path.roverId}>
                <path d={d} fill="none" stroke={color} strokeWidth="1.2" strokeLinecap="round" />
                {depthCm === null &&
                  path.points.map((point) => (
                    <circle
                      key={point.observation.observationId}
                      cx={point.x}
                      cy={point.y}
                      r="1.1"
                      fill={color}
                      opacity="0.55"
                    />
                  ))}
                {depthCm === null && tip && (
                  <circle cx={tip.x} cy={tip.y} r="2.4" fill={color} className="map-tip">
                    <title>{path.label}</title>
                  </circle>
                )}
              </g>
            );
          })}
          {moisturePoints.map(({ x, y, value, observation }) => {
            const band =
              value === null ? undefined : moistureScale.find(({ upperBound }) => value < upperBound);
            const readingLabel = value === null ? 'Sin lectura válida' : `${value} % vol`;
            const capture = new Date(observation.capturedAt).toLocaleString();
            return (
              <circle
                key={observation.observationId}
                cx={x}
                cy={y}
                r="2.1"
                fill={band?.color ?? 'var(--map-unsampled)'}
                stroke="#334c40"
                strokeWidth="0.5"
                strokeDasharray={band ? undefined : '1 0.75'}
              >
                <title>
                  {`${observation.payload.roverLabel} · ${depthCm} cm · ${readingLabel} · captura ${capture}`}
                  {observation.delayedDelivery
                    ? ` · recepción tardía ${new Date(observation.receivedAt).toLocaleString()}`
                    : ''}
                </title>
              </circle>
            );
          })}
        </svg>
        {depthCm !== null && (
          <div className="map-legend">
            <h3 className="subheading">Humedad del suelo · {depthCm} cm</h3>
            <p className="meta">Escala fija (% vol)</p>
            <ul role="list" aria-label="Escala de humedad (% vol)" className="map-scale">
              {moistureScale.map(({ label, color }) => (
                <li key={label}>
                  <span className="map-swatch" style={{ backgroundColor: color }} aria-hidden="true" />
                  {label}
                </li>
              ))}
            </ul>
            <ul role="list" className="map-coverage">
              <li>Lecturas válidas: {validCount}</li>
              <li>
                <span className="map-swatch map-swatch-missing" aria-hidden="true" />
                Sin lectura válida: {moisturePoints.length - validCount}
              </li>
              <li>Zonas sin observaciones: sin marcas</li>
              <li>Línea gris: trayecto confirmado</li>
              {delayedCount > 0 && <li>Observaciones con entrega tardía: {delayedCount}</li>}
            </ul>
          </div>
        )}
      </div>
      {depthCm === null ? (
        <p className="map-caption meta">El trayecto conecta posiciones confirmadas de cada rover.</p>
      ) : (
        <p className="map-caption meta">
          Humedad simulada a profundidad nominal. Solo se colorean muestras confirmadas con lectura
          válida; no se interpola entre puntos. La escala describe humedad, no riesgo de plaga.
        </p>
      )}
    </div>
  );
}
