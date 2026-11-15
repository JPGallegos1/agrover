import type { MissionObservation } from '@agrover/contracts';
import { useMemo } from 'react';

import { EXPECTED_CAPTURES } from './SummaryKpis';

interface ProgressGaugeProps {
  observations: MissionObservation[];
}

export function ProgressGauge({ observations }: ProgressGaugeProps) {
  const stats = useMemo(() => {
    const captures = observations.length;
    const progress = Math.min(100, Math.round((captures / EXPECTED_CAPTURES) * 100));

    const values: number[] = [];
    for (const observation of observations) {
      const reading = observation.payload.measurements.find(
        (item) => item.key === 'soil_moisture' && item.validity === 'valid',
      );
      if (reading && typeof reading.value === 'number') {
        values.push(reading.value);
      }
    }

    const min = values.length ? Math.min(...values) : null;
    const max = values.length ? Math.max(...values) : null;
    const avg =
      values.length > 0
        ? values.reduce((sum, value) => sum + value, 0) / values.length
        : null;

    return { captures, progress, min, max, avg };
  }, [observations]);

  const radius = 78;
  const stroke = 14;
  const circumference = Math.PI * radius;
  const offset = circumference - (stats.progress / 100) * circumference;

  return (
    <section className="gauge-card" aria-labelledby="gauge-heading">
      <h3 id="gauge-heading">Progreso de la misión</h3>
      <div className="gauge-wrap">
        <svg viewBox="0 0 200 120" className="gauge-svg" aria-hidden>
          <path
            d="M 22 100 A 78 78 0 0 1 178 100"
            fill="none"
            stroke="var(--muted)"
            strokeWidth={stroke}
            strokeLinecap="round"
          />
          <path
            d="M 22 100 A 78 78 0 0 1 178 100"
            fill="none"
            stroke="var(--primary)"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="gauge-center">
          <p className="gauge-value tabular-nums">{stats.progress}%</p>
          <p className="gauge-label">Capturas confirmadas</p>
        </div>
      </div>
      <dl className="gauge-stats">
        <div>
          <dt>Máx. humedad</dt>
          <dd className="tabular-nums">
            {stats.max != null ? `${stats.max.toFixed(1)}%` : '—'}
          </dd>
        </div>
        <div>
          <dt>Mín.</dt>
          <dd className="tabular-nums">
            {stats.min != null ? `${stats.min.toFixed(1)}%` : '—'}
          </dd>
        </div>
        <div>
          <dt>Prom.</dt>
          <dd className="tabular-nums">
            {stats.avg != null ? `${stats.avg.toFixed(1)}%` : '—'}
          </dd>
        </div>
      </dl>
      <p className="meta gauge-caption">
        {stats.captures}/{EXPECTED_CAPTURES} capturas del recorrido planificado
      </p>
    </section>
  );
}
