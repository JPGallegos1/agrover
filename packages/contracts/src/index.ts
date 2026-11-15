/** Contratos públicos compartidos entre cliente y servidor. */

export type HealthStatus = 'ok' | 'degraded';

export interface HealthResponse {
  status: HealthStatus;
  service: 'api';
  time: string;
}

/** Identidad canónica de una ejecución de misión (runId). */
export type RunId = string;

export interface MissionRunSummary {
  runId: RunId;
  status: 'pending' | 'running' | 'paused' | 'completed' | 'failed';
}
