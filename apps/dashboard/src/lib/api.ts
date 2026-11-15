import type {
  ApiErrorBody,
  CreateMissionRunRequest,
  CreateMissionRunResponse,
  ListObservationsResponse,
  MissionRunDetail,
} from '@agrover/contracts';

export const apiBase = import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8787';

export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

async function readError(response: Response): Promise<ApiClientError> {
  try {
    const body = (await response.json()) as ApiErrorBody;
    return new ApiClientError(body.error || `Error ${response.status}`, response.status, body.code);
  } catch {
    return new ApiClientError(`Error ${response.status}`, response.status);
  }
}

export async function createMissionRun(
  request: CreateMissionRunRequest = {},
): Promise<CreateMissionRunResponse> {
  const response = await fetch(`${apiBase}/runs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as CreateMissionRunResponse;
}

export async function fetchMissionRun(runId: string): Promise<MissionRunDetail> {
  const response = await fetch(`${apiBase}/runs/${encodeURIComponent(runId)}`);
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as MissionRunDetail;
}

export async function startMissionRun(runId: string): Promise<MissionRunDetail> {
  const response = await fetch(`${apiBase}/runs/${encodeURIComponent(runId)}/start`, {
    method: 'POST',
  });
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as MissionRunDetail;
}

export async function fetchMissionObservations(
  runId: string,
  afterSequence = 0,
): Promise<ListObservationsResponse> {
  const url = new URL(`${apiBase}/runs/${encodeURIComponent(runId)}/observations`);
  if (afterSequence > 0) {
    url.searchParams.set('afterSequence', String(afterSequence));
  }
  const response = await fetch(url);
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ListObservationsResponse;
}

export function missionWebSocketUrl(runId: string): string {
  const httpUrl = new URL(`${apiBase}/runs/${encodeURIComponent(runId)}/ws`);
  httpUrl.protocol = httpUrl.protocol === 'https:' ? 'wss:' : 'ws:';
  return httpUrl.toString();
}
