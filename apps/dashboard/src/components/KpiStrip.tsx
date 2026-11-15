import type { MissionLinkState, MissionObservation } from '@agrover/contracts';
import { Battery, Droplets, Image, Link2 } from 'lucide-react';
import { useMemo } from 'react';

interface KpiStripProps {
  observations: MissionObservation[];
  link: MissionLinkState | null;
  noticeCount: number;
}

export function KpiStrip({ observations, link, noticeCount }: KpiStripProps) {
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

    return {
      avgBattery,
      captures: observations.length,
      pending: link?.pendingCaptureCount ?? 0,
      moisture,
      linkOk: link?.status !== 'disconnected',
    };
  }, [observations, link]);

  return (
    <section className="kpi-strip" aria-label="Resumen del lote">
      <article className="kpi-card">
        <Battery className="kpi-icon" aria-hidden />
        <div>
          <p className="kpi-label">Batería media</p>
          <p className="kpi-value tabular-nums">
            {stats.avgBattery != null ? `${stats.avgBattery}%` : '—'}
          </p>
        </div>
      </article>
      <article className="kpi-card">
        <Image className="kpi-icon" aria-hidden />
        <div>
          <p className="kpi-label">Capturas confirmadas</p>
          <p className="kpi-value tabular-nums">
            {stats.captures}
            {stats.pending > 0 ? (
              <span className="kpi-sub"> · {stats.pending} en cola</span>
            ) : null}
          </p>
        </div>
      </article>
      <article className="kpi-card">
        <Link2 className="kpi-icon" aria-hidden />
        <div>
          <p className="kpi-label">Enlace</p>
          <p className="kpi-value">{stats.linkOk ? 'Activo' : 'Cortado'}</p>
        </div>
      </article>
      <article className="kpi-card">
        <Droplets className="kpi-icon" aria-hidden />
        <div>
          <p className="kpi-label">Humedad (punto)</p>
          <p className="kpi-value tabular-nums">
            {stats.moisture != null ? `${stats.moisture}%` : '—'}
          </p>
        </div>
      </article>
      <article className="kpi-card kpi-card-wide">
        <div>
          <p className="kpi-label">Hallazgos / avisos</p>
          <p className="kpi-value tabular-nums">{noticeCount}</p>
        </div>
      </article>
    </section>
  );
}
