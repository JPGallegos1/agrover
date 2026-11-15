/** Public contracts shared by client and server. */

export type HealthStatus = 'ok' | 'degraded';

export interface HealthResponse {
  status: HealthStatus;
  service: 'api';
  time: string;
}

/** Canonical identity of a mission run (runId). */
export type RunId = string;

export interface MissionRunSummary {
  runId: RunId;
  status: 'pending' | 'running' | 'paused' | 'completed' | 'failed';
}
