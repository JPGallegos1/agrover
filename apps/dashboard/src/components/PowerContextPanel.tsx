import type { PowerRegionalContext } from '@agrover/contracts';
import { CloudSun } from 'lucide-react';

import { FIELD_COPY } from '../lib/field-copy';

function statusLabel(status: PowerRegionalContext['status']): string {
  switch (status) {
    case 'ready':
      return 'disponible';
    case 'absent':
      return 'sin contexto';
    case 'rate_limited':
      return 'límite de solicitudes';
    case 'unavailable':
      return 'proveedor no disponible';
    case 'provider_error':
      return 'error del proveedor';
    default:
      return status;
  }
}

function readingDisplay(
  value: number | null,
  validity: 'valid' | 'missing' | 'invalid',
): string {
  if (validity === 'missing' || value === null) {
    return 'faltante';
  }
  if (validity === 'invalid') {
    return 'inválido';
  }
  return String(value);
}

/** Etiquetas en español para parámetros POWER conocidos. */
function parameterLabelEs(key: string, fallback: string): string {
  const map: Record<string, string> = {
    T2M: 'Temperatura a 2 m',
    T2M_MAX: 'Temperatura máxima a 2 m',
    T2M_MIN: 'Temperatura mínima a 2 m',
    RH2M: 'Humedad relativa a 2 m',
    PRECTOTCORR: 'Precipitación corregida',
    WS2M: 'Velocidad del viento a 2 m',
    ALLSKY_SFC_SW_DWN: 'Radiación solar de onda corta',
    GWETROOT: 'Humedad radicular (modelo)',
    GWETPROF: 'Perfil de humedad del suelo (modelo)',
  };
  return map[key] ?? fallback;
}

export function PowerContextPanel({ power }: { power: PowerRegionalContext }) {
  return (
    <section className="panel team-card" aria-labelledby="power-heading">
      <div className="team-card-head">
        <span className="team-card-icon">
          <CloudSun aria-hidden />
        </span>
        <div>
          <h2 id="power-heading">{FIELD_COPY.climateTitle}</h2>
          <p className="meta" style={{ margin: 0 }}>
            <span className="badge badge-power">{FIELD_COPY.climateNote}</span>
          </p>
        </div>
      </div>

      <dl className="facts">
        <div>
          <dt>Estado</dt>
          <dd>
            <span
              className={`badge${power.status === 'ready' ? ' badge-connected' : ' badge-disconnected'}`}
            >
              {statusLabel(power.status)}
            </span>
          </dd>
        </div>
        <div>
          <dt>Fuente</dt>
          <dd>
            {power.provider}
            {power.apiVersion ? ` ${power.apiVersion}` : ''}
            {power.sources.length > 0 ? ` · ${power.sources.join(', ')}` : ''}
          </dd>
        </div>
        <div>
          <dt>Estándar temporal</dt>
          <dd>{power.timeStandard}</dd>
        </div>
        <div>
          <dt>Escala espacial</dt>
          <dd>{power.spatialScale}</dd>
        </div>
        <div>
          <dt>Zona consultada</dt>
          <dd className="tabular-nums">
            {power.zone.label} ({power.zone.latitude.toFixed(4)},{' '}
            {power.zone.longitude.toFixed(4)})
          </dd>
        </div>
        <div>
          <dt>Período</dt>
          <dd>
            {power.period.startDate} → {power.period.endDate}
          </dd>
        </div>
      </dl>

      <h3 className="subheading">Parámetros</h3>
      <ul className="list">
        {power.parameters.map((parameter) => (
          <li key={parameter.key}>
            <strong>{parameterLabelEs(parameter.key, parameter.label)}</strong>
            <span className="meta">
              {' '}
              ({parameter.unit}) · <code>{parameter.key}</code>
            </span>
          </li>
        ))}
      </ul>

      {power.error && (
        <div className="link-callout" role="status">
          <p className="meta" style={{ margin: 0 }}>
            <strong>Contexto no disponible:</strong> {power.error.message} No se sustituye por
            valores inventados.
          </p>
        </div>
      )}

      {power.status === 'ready' && power.series.length > 0 && (
        <div className="power-series">
          <h3 className="subheading">Serie diaria</h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  {power.parameters.map((parameter) => (
                    <th key={parameter.key} scope="col">
                      {parameterLabelEs(parameter.key, parameter.label)}
                      <span className="meta"> ({parameter.unit})</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {power.series.map((day) => (
                  <tr key={day.dateKey}>
                    <td className="tabular-nums">{day.date}</td>
                    {power.parameters.map((parameter) => {
                      const reading = day.readings.find((item) => item.key === parameter.key);
                      return (
                        <td key={parameter.key} className="tabular-nums">
                          {reading
                            ? readingDisplay(reading.value, reading.validity)
                            : 'faltante'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
