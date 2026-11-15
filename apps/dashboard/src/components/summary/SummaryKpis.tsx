import type { MissionLinkState, MissionObservation } from '@agrover/contracts';
import { Battery, Droplets, Image, Link2, Sprout, Truck } from 'lucide-react';
import { useMemo } from 'react';

const EXPECTED_CAPTURES = 24;

interface SummaryKpisProps {
  observations: MissionObservation[];
  link: MissionLinkState | null;
  noticeCount: number;
  roverCount?: number;
}

export function SummaryKpis({
  observations,
  link,
  noticeCount,
  roverCount = 2,
}: SummaryKpisProps) {
  const stats = useMemo(() => {
    const byRover = new Map<string, MissionObservation>();
    for (const observation of observations) {
      const previous = byRover.get(observation.roverId);
      if (!previous || observation.sequence > previous.sequence) {
        byRover.set(observation.roverId, observation);
      }
    }
    const latest = [...byRover.values()];
    const batteries = latest.map((item) => item.payload.batteryPercent);
    const avgBattery =
      batteries.length > 0
        ? Math.round(batteries.reduce((a, b) => a + b, 0) / batteries.length)
        : null;

    let moisture: number | null = null;
    for (const observation of latest) {
      const reading = observation.payload.measurements.find(
        (item) => item.key === 'soil_moisture' && item.validity === 'valid',
      );
      if (reading && typeof reading.value === 'number') {
        moisture = reading.value;
        break;
      }
    }

    const activeRovers = latest.length;
    const captures = observations.length;
    const capturePct =
      EXPECTED_CAPTURES > 0 ? Math.round((captures / EXPECTED_CAPTURES) * 100) : 0;

    return {
      avgBattery,
      captures,
      capturePct,
      moisture,
      activeRovers,
      linkOk: link?.status !== 'disconnected',
      pending: link?.pendingCaptureCount ?? 0,
    };
  }, [observations, link]);

  return (
    <section className="summary-kpis" aria-label="Indicadores del lote">
      <article className="summary-kpi">
        <span className="summary-kpi-icon">
          <Truck aria-hidden />
        </span>
        <div>
          <p className="summary-kpi-label">Rovers operativos</p>
          <p className="summary-kpi-value tabular-nums">
            {stats.activeRovers}/{roverCount}
          </p>
          <p className="summary-kpi-qualifier">
            {stats.activeRovers >= roverCount ? 'Flota completa' : 'Esperando señales'}
          </p>
        </div>
      </article>

      <article className="summary-kpi">
        <span className="summary-kpi-icon">
          <Image aria-hidden />
        </span>
        <div>
          <p className="summary-kpi-label">Capturas confirmadas</p>
          <p className="summary-kpi-value tabular-nums">
            {stats.captures}/{EXPECTED_CAPTURES}
          </p>
          <p className="summary-kpi-qualifier">
            {stats.capturePct}% del recorrido
            {stats.pending > 0 ? ` · ${stats.pending} en cola` : ''}
          </p>
        </div>
      </article>

      <article className="summary-kpi">
        <span className="summary-kpi-icon">
          <Sprout aria-hidden />
        </span>
        <div>
          <p className="summary-kpi-label">Hallazgos / avisos</p>
          <p className="summary-kpi-value tabular-nums">{noticeCount}</p>
          <p className="summary-kpi-qualifier">
            {noticeCount === 0 ? 'Sin novedades' : 'Requieren revisión'}
          </p>
        </div>
      </article>

      <article className="summary-kpi">
        <span className="summary-kpi-icon">
          <Link2 aria-hidden />
        </span>
        <div>
          <p className="summary-kpi-label">Enlace</p>
          <p className="summary-kpi-value">{stats.linkOk ? 'Activo' : 'Corte'}</p>
          <p className="summary-kpi-qualifier">
            {stats.linkOk ? 'Recepción confirmada' : 'Última ubicación conocida'}
          </p>
        </div>
      </article>

      <article className="summary-kpi">
        <span className="summary-kpi-icon">
          <Battery aria-hidden />
        </span>
        <div>
          <p className="summary-kpi-label">Batería media</p>
          <p className="summary-kpi-value tabular-nums">
            {stats.avgBattery != null ? `${stats.avgBattery}%` : '—'}
          </p>
          <p className="summary-kpi-qualifier">
            {stats.avgBattery == null
              ? 'Sin lecturas'
              : stats.avgBattery >= 60
                ? 'Buena'
                : stats.avgBattery >= 30
                  ? 'Atenuada'
                  : 'Baja'}
          </p>
        </div>
      </article>

      <article className="summary-kpi">
        <span className="summary-kpi-icon">
          <Droplets aria-hidden />
        </span>
        <div>
          <p className="summary-kpi-label">Humedad de suelo</p>
          <p className="summary-kpi-value tabular-nums">
            {stats.moisture != null ? `${stats.moisture.toFixed(1)}%` : '—'}
          </p>
          <p className="summary-kpi-qualifier">Último punto válido</p>
        </div>
      </article>
    </section>
  );
}

export { EXPECTED_CAPTURES };
