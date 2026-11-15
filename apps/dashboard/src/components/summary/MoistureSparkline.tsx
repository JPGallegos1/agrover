import type { MissionObservation } from '@agrover/contracts';
import { useMemo } from 'react';

interface MoistureSparklineProps {
  observations: MissionObservation[];
}

export function MoistureSparkline({ observations }: MoistureSparklineProps) {
  const series = useMemo(() => {
    const points: Array<{
      sequence: number;
      value: number | null;
      validity: 'valid' | 'missing' | 'invalid';
    }> = [];
    for (const observation of observations) {
      const reading = observation.payload.measurements.find(
        (item) => item.key === 'soil_moisture',
      );
      if (!reading) continue;
      points.push({
        sequence: observation.sequence,
        value: typeof reading.value === 'number' ? reading.value : null,
        validity: reading.validity,
      });
    }
    return points;
  }, [observations]);

  const validValues = series
    .filter((item) => item.validity === 'valid' && item.value != null)
    .map((item) => item.value as number);

  const latestValid = validValues.length > 0 ? validValues[validValues.length - 1] : null;
  const statusLabel =
    latestValid == null
      ? 'Sin datos'
      : latestValid >= 25
        ? 'Óptimo'
        : latestValid >= 15
          ? 'Atención'
          : 'Bajo';

  const width = 280;
  const height = 72;
  const pad = 6;

  const path = useMemo(() => {
    if (validValues.length < 2) return '';
    const min = Math.min(...validValues);
    const max = Math.max(...validValues);
    const span = Math.max(0.01, max - min);
    return validValues
      .map((value, index) => {
        const x = pad + (index / (validValues.length - 1)) * (width - pad * 2);
        const y = height - pad - ((value - min) / span) * (height - pad * 2);
        return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [validValues]);

  const areaPath = path
    ? `${path} L${width - pad},${height - pad} L${pad},${height - pad} Z`
    : '';

  return (
    <section className="moisture-card" aria-labelledby="moisture-heading">
      <div className="moisture-card-head">
        <div>
          <h3 id="moisture-heading">Humedad del suelo</h3>
          <p className="meta" style={{ margin: 0 }}>
            Evolución en observaciones confirmadas
          </p>
        </div>
        <span
          className={`moisture-badge${statusLabel === 'Óptimo' ? ' is-ok' : statusLabel === 'Atención' ? ' is-warn' : ''}`}
        >
          {statusLabel}
        </span>
      </div>

      {series.length === 0 ? (
        <p className="meta">Todavía no hay mediciones confirmadas.</p>
      ) : (
        <>
          <svg
            className="moisture-spark"
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="Serie de humedad del suelo"
          >
            <defs>
              <linearGradient id="moistureFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(47, 107, 44, 0.35)" />
                <stop offset="100%" stopColor="rgba(47, 107, 44, 0.02)" />
              </linearGradient>
            </defs>
            {areaPath ? <path d={areaPath} fill="url(#moistureFill)" /> : null}
            {path ? (
              <path d={path} fill="none" stroke="#2F6B2C" strokeWidth="2.5" />
            ) : null}
          </svg>
          <ul className="moisture-validity" aria-label="Estado de lecturas">
            <li>
              Válidas:{' '}
              <strong className="tabular-nums">
                {series.filter((item) => item.validity === 'valid').length}
              </strong>
            </li>
            <li>
              Faltantes:{' '}
              <strong className="tabular-nums">
                {series.filter((item) => item.validity === 'missing').length}
              </strong>
            </li>
            <li>
              Inválidas:{' '}
              <strong className="tabular-nums">
                {series.filter((item) => item.validity === 'invalid').length}
              </strong>
            </li>
          </ul>
        </>
      )}
    </section>
  );
}
