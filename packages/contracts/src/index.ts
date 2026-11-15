/** Public contracts shared by client and server. */

export type HealthStatus = 'ok' | 'degraded';

export interface HealthResponse {
  status: HealthStatus;
  service: 'api';
  time: string;
}

/** Canonical identity of a mission run (runId). */
export type RunId = string;

export type MissionRunStatus = 'pending' | 'running' | 'paused' | 'completed' | 'failed';

/**
 * Provenance of demo data or context.
 * `synthetic` distinguishes the simulated scenario from real POWER data or AI interpretations.
 */
export type DataProvenance = 'synthetic' | 'external_power' | 'ai_interpretation';

export interface ScenarioZone {
  label: string;
  latitude: number;
  longitude: number;
}

/** Scenario period (ISO `YYYY-MM-DD` dates), distinct from simulated mission time. */
export interface ScenarioPeriod {
  startDate: string;
  endDate: string;
}

/** Descriptive scenario parameter; does not set agronomic thresholds. */
export interface ScenarioParameter {
  key: string;
  label: string;
  unit?: string;
  description?: string;
}

/**
 * Monitoring scenario context (crop + growth stage + area/period).
 * The crop is illustrative: the platform is not restricted to maize or any single crop.
 */
export interface ScenarioContext {
  key: string;
  name: string;
  provenance: Extract<DataProvenance, 'synthetic'>;
  crop: string;
  growthStage: string;
  zone: ScenarioZone;
  period: ScenarioPeriod;
  parameters: ScenarioParameter[];
  notes?: string;
}

/** T.A.T.U. represented in a mission run (initial identity; no live telemetry yet). */
export interface RepresentedRover {
  roverId: string;
  label: string;
  status: 'ready' | 'idle' | 'offline';
}

export interface MissionRunSummary {
  runId: RunId;
  status: MissionRunStatus;
}

/** Public mission run view: identity, status, scenario and rovers. */
export interface MissionRunDetail {
  runId: RunId;
  status: MissionRunStatus;
  scenario: ScenarioContext;
  rovers: RepresentedRover[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateMissionRunRequest {
  /** Scenario key; defaults to the server's demo scenario. */
  scenarioKey?: string;
}

export type CreateMissionRunResponse = MissionRunDetail;

export interface ApiErrorBody {
  error: string;
  code?: string;
}
