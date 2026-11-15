/** Contratos públicos compartidos entre cliente y servidor. */

export type HealthStatus = 'ok' | 'degraded';

export interface HealthResponse {
  status: HealthStatus;
  service: 'api';
  time: string;
}

/** Identidad canónica de una ejecución de misión (runId). */
export type RunId = string;

export type MissionRunStatus = 'pending' | 'running' | 'paused' | 'completed' | 'failed';

/**
 * Procedencia de un dato o contexto en la demo.
 * `synthetic` distingue el escenario simulado de POWER real o interpretaciones de IA.
 */
export type DataProvenance = 'synthetic' | 'external_power' | 'ai_interpretation';

export interface ScenarioZone {
  label: string;
  latitude: number;
  longitude: number;
}

/** Período del escenario (fechas ISO `YYYY-MM-DD`), distinto del tiempo simulado de la misión. */
export interface ScenarioPeriod {
  startDate: string;
  endDate: string;
}

/** Parámetro descriptivo del escenario; no fija umbrales agronómicos. */
export interface ScenarioParameter {
  key: string;
  label: string;
  unit?: string;
  description?: string;
}

/**
 * Contexto de escenario de monitoreo (cultivo + estadio + zona/período).
 * El cultivo es ilustrativo: la plataforma no queda fijada a maíz ni a un único cultivo.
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

/** T.A.T.U. representado en una ejecución (identidad inicial; sin telemetría viva aún). */
export interface RepresentedRover {
  roverId: string;
  label: string;
  status: 'ready' | 'idle' | 'offline';
}

export interface MissionRunSummary {
  runId: RunId;
  status: MissionRunStatus;
}

/** Vista pública de una ejecución: identidad, estado, escenario y rovers. */
export interface MissionRunDetail {
  runId: RunId;
  status: MissionRunStatus;
  scenario: ScenarioContext;
  rovers: RepresentedRover[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateMissionRunRequest {
  /** Clave de escenario; por defecto el escenario de demostración del servidor. */
  scenarioKey?: string;
}

export type CreateMissionRunResponse = MissionRunDetail;

export interface ApiErrorBody {
  error: string;
  code?: string;
}
