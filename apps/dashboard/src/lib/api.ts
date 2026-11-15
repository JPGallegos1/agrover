import type {
  ApiErrorBody,
  ConversationChannel,
  CreateMissionRunRequest,
  CreateMissionRunResponse,
  GetEventAnalysisResponse,
  GetMissionConversationResponse,
  GetPowerContextResponse,
  ListEventAnalysesResponse,
  ListNoticesResponse,
  ListObservationsResponse,
  MissionAvailableContext,
  MissionNotice,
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

export async function fetchMissionNotices(runId: string): Promise<ListNoticesResponse> {
  const response = await fetch(`${apiBase}/runs/${encodeURIComponent(runId)}/notices`);
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ListNoticesResponse;
}

export async function fetchMissionNotice(
  runId: string,
  noticeId: string,
): Promise<MissionNotice> {
  const response = await fetch(
    `${apiBase}/runs/${encodeURIComponent(runId)}/notices/${encodeURIComponent(noticeId)}`,
  );
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as MissionNotice;
}

export async function fetchEventAnalyses(runId: string): Promise<ListEventAnalysesResponse> {
  const response = await fetch(`${apiBase}/runs/${encodeURIComponent(runId)}/analyses`);
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as ListEventAnalysesResponse;
}

export async function fetchEventAnalysis(
  runId: string,
  noticeId: string,
): Promise<GetEventAnalysisResponse> {
  const response = await fetch(
    `${apiBase}/runs/${encodeURIComponent(runId)}/notices/${encodeURIComponent(noticeId)}/analysis`,
  );
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as GetEventAnalysisResponse;
}

export async function retryEventAnalysis(
  runId: string,
  noticeId: string,
): Promise<GetEventAnalysisResponse> {
  const response = await fetch(
    `${apiBase}/runs/${encodeURIComponent(runId)}/notices/${encodeURIComponent(noticeId)}/analysis/retry`,
    { method: 'POST' },
  );
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as GetEventAnalysisResponse;
}

export async function fetchMissionAvailableContext(
  runId: string,
): Promise<MissionAvailableContext> {
  const response = await fetch(
    `${apiBase}/runs/${encodeURIComponent(runId)}/available-context`,
  );
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as MissionAvailableContext;
}

export async function fetchMissionPowerContext(
  runId: string,
): Promise<GetPowerContextResponse> {
  const response = await fetch(
    `${apiBase}/runs/${encodeURIComponent(runId)}/power-context`,
  );
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as GetPowerContextResponse;
}

export async function fetchMissionConversation(
  runId: string,
  channel: ConversationChannel = 'dashboard',
): Promise<GetMissionConversationResponse> {
  const url = new URL(`${apiBase}/runs/${encodeURIComponent(runId)}/conversation`);
  if (channel !== 'dashboard') {
    url.searchParams.set('channel', channel);
  }
  const response = await fetch(url);
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as GetMissionConversationResponse;
}

/**
 * Envía un mensaje y devuelve la Response SSE (el caller consume el stream).
 * Credenciales y herramientas permanecen en el servidor.
 * El canal aísla el hilo; RoVertito consulta los mismos registros de la ejecución.
 */
export async function postConversationMessageStream(
  runId: string,
  content: string,
  channel: ConversationChannel = 'dashboard',
  signal?: AbortSignal,
): Promise<Response> {
  const url = new URL(
    `${apiBase}/runs/${encodeURIComponent(runId)}/conversation/messages`,
  );
  if (channel !== 'dashboard') {
    url.searchParams.set('channel', channel);
  }
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content, channel }),
    signal,
  });
  if (!response.ok) {
    throw await readError(response);
  }
  return response;
}

export function evidenceContentUrl(contentPath: string): string {
  if (contentPath.startsWith('http://') || contentPath.startsWith('https://')) {
    return contentPath;
  }
  return `${apiBase}${contentPath.startsWith('/') ? '' : '/'}${contentPath}`;
}

export function missionWebSocketUrl(runId: string): string {
  const httpUrl = new URL(`${apiBase}/runs/${encodeURIComponent(runId)}/ws`);
  httpUrl.protocol = httpUrl.protocol === 'https:' ? 'wss:' : 'ws:';
  return httpUrl.toString();
}
