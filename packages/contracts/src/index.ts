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

/** Origen de los datos de un escenario. En el MVP los registros de misión son sintéticos. */
export type ScenarioProvenance = 'synthetic';

/** Parámetro medido que el escenario representa; la unidad queda nula mientras no esté definida. */
export interface ScenarioParameter {
  key: string;
  label: string;
  unit: string | null;
  note?: string;
}

/** Configuración de un escenario de monitoreo: cultivo, hallazgo buscado, estadio, zona y período. */
export interface ScenarioContext {
  scenarioKey: string;
  title: string;
  provenance: ScenarioProvenance;
  provenanceNote: string;
  crop: string;
  cropStage: string;
  monitoringTarget: string;
  zone: {
    name: string;
    latitude: number;
    longitude: number;
  };
  /** Período del escenario en fechas ISO (YYYY-MM-DD), distinto del tiempo real de presentación. */
  period: {
    start: string;
    end: string;
  };
  parameters: ScenarioParameter[];
}

/** T.A.T.U. representado en una ejecución. */
export interface RoverSummary {
  roverId: string;
  name: string;
}

export interface MissionRunSummary {
  runId: RunId;
  status: MissionRunStatus;
  scenarioKey: string;
  createdAt: string;
}

export interface MissionRun extends MissionRunSummary {
  updatedAt: string;
  scenario: ScenarioContext;
  rovers: RoverSummary[];
}

export interface CreateMissionRunRequest {
  scenarioKey?: string;
}

export interface MissionRunListResponse {
  runs: MissionRunSummary[];
}

export interface ScenarioListResponse {
  scenarios: ScenarioContext[];
}

export interface ApiErrorResponse {
  error: string;
}
