import type { EventAnalysis, MissionObservation } from '@agrover/contracts';

import {
  LOTE_CAMPAIGN,
  LOTE_CROP,
  LOTE_DISPLAY_NAME,
  LOTE_GROWTH_STAGE,
} from '../../lib/plot';

interface MapInsightCardProps {
  observation: MissionObservation | null;
  analysis: EventAnalysis | null;
  captureProgress: number;
}

function readingValue(
  observation: MissionObservation,
  key: string,
): { label: string; display: string } | null {
  const reading = observation.payload.measurements.find((item) => item.key === key);
  if (!reading) return null;
  const display =
    reading.validity === 'valid' && typeof reading.value === 'number'
      ? `${reading.value}${reading.unit ? ` ${reading.unit}` : ''}`
      : reading.validity === 'missing'
        ? 'faltante'
        : 'inválida';
  return { label: reading.label, display };
}

export function MapInsightCard({
  observation,
  analysis,
  captureProgress,
}: MapInsightCardProps) {
  const moisture = observation ? readingValue(observation, 'soil_moisture') : null;
  const temperature = observation ? readingValue(observation, 'soil_temperature') : null;
  const ec = observation ? readingValue(observation, 'soil_ec') : null;

  const insight =
    analysis?.status === 'complete' && analysis.content.trim()
      ? analysis.content.trim()
      : analysis?.status === 'running' || analysis?.status === 'pending'
        ? 'RoVertito está analizando el último evento…'
        : 'Sin novedades del análisis';

  const health = Math.max(0, Math.min(100, captureProgress));

  return (
    <aside className="map-insight-card" aria-label="Ficha del lote">
      <p className="map-insight-kicker">Área supervisada</p>
      <h3>{LOTE_DISPLAY_NAME}</h3>
      <p className="meta" style={{ margin: '0.15rem 0 0.65rem' }}>
        {LOTE_CROP} · {LOTE_GROWTH_STAGE} · campaña {LOTE_CAMPAIGN}
      </p>

      <div className="map-insight-health">
        <div className="map-insight-health-row">
          <span>Avance del recorrido</span>
          <strong className="tabular-nums">{health}%</strong>
        </div>
        <div className="map-insight-health-track" aria-hidden>
          <span style={{ width: `${health}%` }} />
        </div>
      </div>

      <h4 className="map-insight-section">Registro de sensores</h4>
      {observation ? (
        <table className="map-insight-table">
          <tbody>
            <tr>
              <th scope="row">Rover</th>
              <td>{observation.payload.roverLabel}</td>
            </tr>
            {temperature && (
              <tr>
                <th scope="row">{temperature.label}</th>
                <td className="tabular-nums">{temperature.display}</td>
              </tr>
            )}
            {moisture && (
              <tr>
                <th scope="row">{moisture.label}</th>
                <td className="tabular-nums">{moisture.display}</td>
              </tr>
            )}
            {ec && (
              <tr>
                <th scope="row">{ec.label}</th>
                <td className="tabular-nums">{ec.display}</td>
              </tr>
            )}
          </tbody>
        </table>
      ) : (
        <p className="meta">Sin registros confirmados todavía.</p>
      )}

      <div className="map-insight-ai">
        <p className="map-insight-ai-label">Insight de RoVertito</p>
        <p>{insight}</p>
      </div>
    </aside>
  );
}
