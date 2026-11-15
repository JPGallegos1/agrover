import type { MissionObservation } from '@agrover/contracts';
import { useMemo, type CSSProperties } from 'react';

interface BatteryLevelBarProps {
  observations: MissionObservation[];
}

export function BatteryLevelBar({ observations }: BatteryLevelBarProps) {
  const batteries = useMemo(() => {
    const byRover = new Map<string, { label: string; percent: number; sequence: number }>();
    for (const observation of observations) {
      const previous = byRover.get(observation.roverId);
      if (!previous || observation.sequence > previous.sequence) {
        byRover.set(observation.roverId, {
          label: observation.payload.roverLabel,
          percent: observation.payload.batteryPercent,
          sequence: observation.sequence,
        });
      }
    }
    return [...byRover.values()].map(({ label, percent }) => ({ label, percent }));
  }, [observations]);

  const avg =
    batteries.length > 0
      ? Math.round(batteries.reduce((sum, item) => sum + item.percent, 0) / batteries.length)
      : null;

  const bars = 48;

  return (
    <section className="level-bar-card" aria-labelledby="level-bar-heading">
      <div className="level-bar-head">
        <h3 id="level-bar-heading">Nivel de batería</h3>
        <p className="meta" style={{ margin: 0 }}>
          {avg != null
            ? `Media ${avg}% · ${batteries.map((item) => `${item.label} ${item.percent}%`).join(' · ')}`
            : 'Sin lecturas de batería'}
        </p>
      </div>
      <div
        className="level-bar"
        role="img"
        aria-label={avg != null ? `Batería media ${avg} por ciento` : 'Sin datos'}
      >
        {Array.from({ length: bars }, (_, index) => {
          const threshold = ((index + 1) / bars) * 100;
          const active = avg != null && threshold <= avg;
          return (
            <span
              key={index}
              className={`level-bar-tick${active ? ' is-active' : ''}`}
              style={{ '--tick-i': index } as CSSProperties}
            />
          );
        })}
        {avg != null ? (
          <span className="level-bar-marker" style={{ left: `${avg}%` }} />
        ) : null}
      </div>
    </section>
  );
}
