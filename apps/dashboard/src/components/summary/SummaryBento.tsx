import type {
  EventAnalysis,
  MissionLinkState,
  MissionObservation,
  MissionRunStatus,
  PowerRegionalContext,
} from '@agrover/contracts';

import { MissionMap } from '../MissionMap';
import { RoveritoChat } from '../RoveritoChat';
import { BatteryLevelBar } from './BatteryLevelBar';
import { MapInsightCard } from './MapInsightCard';
import { MoistureSparkline } from './MoistureSparkline';
import { ProgressGauge } from './ProgressGauge';
import { EXPECTED_CAPTURES, SummaryKpis } from './SummaryKpis';
import { StatusToggles } from './StatusToggles';
import { WeatherHeroCard } from './WeatherHeroCard';

interface SummaryBentoProps {
  runId: string;
  status: MissionRunStatus | null;
  observations: MissionObservation[];
  noticesCount: number;
  link: MissionLinkState | null;
  power: PowerRegionalContext | null;
  powerLoading?: boolean;
  powerError?: string | null;
  analysis: EventAnalysis | null;
  zoneCenter: { latitude: number; longitude: number };
}

export function SummaryBento({
  runId,
  status,
  observations,
  noticesCount,
  link,
  power,
  powerLoading,
  powerError,
  analysis,
  zoneCenter,
}: SummaryBentoProps) {
  const latestObservation =
    observations.length > 0
      ? [...observations].sort((a, b) => b.sequence - a.sequence)[0] ?? null
      : null;

  const captureProgress = Math.min(
    100,
    Math.round((observations.length / EXPECTED_CAPTURES) * 100),
  );

  return (
    <div className="summary-bento">
      <div className="summary-bento-left">
        <WeatherHeroCard
          power={power}
          loading={powerLoading}
          errorMessage={powerError}
        />
        <SummaryKpis
          observations={observations}
          link={link}
          noticeCount={noticesCount}
        />
        <MoistureSparkline observations={observations} />
        <div className="summary-left-footer">
          <StatusToggles status={status} link={link} />
          <BatteryLevelBar observations={observations} />
        </div>
      </div>

      <div className="summary-bento-main">
        <section className="summary-map-panel" aria-labelledby="summary-map-heading">
          <div className="summary-map-head">
            <h2 id="summary-map-heading">Mapa del lote</h2>
          </div>
          <MissionMap
            observations={observations}
            link={link}
            zoneCenter={zoneCenter}
            embedded
            hideCaption
            overlay={
              <MapInsightCard
                observation={latestObservation}
                analysis={analysis}
                captureProgress={captureProgress}
              />
            }
          />
        </section>

        <div className="summary-bento-bottom">
          <ProgressGauge observations={observations} />
          <div className="summary-assistant">
            <RoveritoChat runId={runId} compact />
          </div>
        </div>
      </div>
    </div>
  );
}
