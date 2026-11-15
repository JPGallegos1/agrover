import type {
  ApiErrorResponse,
  CreateMissionRunRequest,
  MissionRun,
  MissionRunListResponse,
} from '@agrover/contracts';

export const apiBase = import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8787';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, init);
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiErrorResponse | null;
    throw new Error(body?.error ?? `La API respondió ${response.status}`);
  }
  return (await response.json()) as T;
}

export const runQueryKeys = {
  all: ['runs'] as const,
  detail: (runId: string) => ['runs', runId] as const,
};

export function listRuns(): Promise<MissionRunListResponse> {
  return request('/runs');
}

export function getRun(runId: string): Promise<MissionRun> {
  return request(`/runs/${encodeURIComponent(runId)}`);
}

export function createRun(input: CreateMissionRunRequest = {}): Promise<MissionRun> {
  return request('/runs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

const statusLabels: Record<MissionRun['status'], string> = {
  pending: 'Pendiente de inicio',
  running: 'En curso',
  paused: 'En pausa',
  completed: 'Finalizada',
  failed: 'Fallida',
};

export function statusLabel(status: MissionRun['status']): string {
  return statusLabels[status];
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'medium' });
}
