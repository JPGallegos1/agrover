import type { PowerRegionalContext } from '@agrover/contracts';
import { CloudSun, Droplets, Thermometer, Wind } from 'lucide-react';

import { FIELD_COPY } from '../../lib/field-copy';

function latestReading(
  power: PowerRegionalContext,
  key: string,
): { value: number | null; unit: string; validity: string } | null {
  const parameter = power.parameters.find((item) => item.key === key);
  if (!parameter) return null;
  for (let i = power.series.length - 1; i >= 0; i -= 1) {
    const day = power.series[i];
    const reading = day?.readings.find((item) => item.key === key);
    if (reading) {
      return { value: reading.value, unit: parameter.unit, validity: reading.validity };
    }
  }
  return { value: null, unit: parameter.unit, validity: 'missing' };
}

function formatValue(
  reading: { value: number | null; unit: string; validity: string } | null,
  digits = 1,
): string {
  if (!reading || reading.validity !== 'valid' || reading.value == null) {
    return '—';
  }
  return `${reading.value.toFixed(digits)}${reading.unit ? ` ${reading.unit}` : ''}`;
}

export function WeatherHeroCard({
  power,
  loading,
  errorMessage,
}: {
  power: PowerRegionalContext | null;
  loading?: boolean;
  errorMessage?: string | null;
}) {
  const today = new Date();
  const dateLabel = today.toLocaleDateString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const temp = power ? latestReading(power, 'T2M') : null;
  const wind = power ? latestReading(power, 'WS2M') : null;
  const humidity = power ? latestReading(power, 'RH2M') : null;
  const precip = power ? latestReading(power, 'PRECTOTCORR') : null;

  return (
    <section className="weather-hero" aria-labelledby="weather-hero-heading">
      <div className="weather-hero-main">
        <CloudSun className="weather-hero-icon" aria-hidden />
        <div>
          <p className="weather-hero-kicker">{FIELD_COPY.climateTitle}</p>
          <h2 id="weather-hero-heading" className="weather-hero-date">
            {dateLabel}
          </h2>
          <p className="weather-hero-note">{FIELD_COPY.climateNote}</p>
        </div>
      </div>

      {loading && <p className="weather-hero-status">Consultando clima regional…</p>}
      {errorMessage && (
        <p className="weather-hero-status" role="status">
          {errorMessage}
        </p>
      )}

      {!loading && !errorMessage && (
        <div className="weather-hero-stats">
          <article className="weather-mini">
            <Thermometer aria-hidden />
            <div>
              <p>Temperatura</p>
              <strong className="tabular-nums">{formatValue(temp)}</strong>
            </div>
          </article>
          <article className="weather-mini">
            <Wind aria-hidden />
            <div>
              <p>Viento</p>
              <strong className="tabular-nums">{formatValue(wind)}</strong>
            </div>
          </article>
          <article className="weather-mini">
            <Droplets aria-hidden />
            <div>
              <p>Humedad</p>
              <strong className="tabular-nums">{formatValue(humidity)}</strong>
            </div>
          </article>
          {precip && (
            <article className="weather-mini weather-mini-wide">
              <div>
                <p>Precipitación</p>
                <strong className="tabular-nums">{formatValue(precip, 2)}</strong>
              </div>
            </article>
          )}
        </div>
      )}
    </section>
  );
}
