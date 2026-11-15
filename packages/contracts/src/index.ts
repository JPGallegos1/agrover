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

/** T.A.T.U. representado en una ejecución (identidad inicial; telemetría viva vía observaciones). */
export interface RepresentedRover {
  roverId: string;
  label: string;
  status: 'ready' | 'idle' | 'offline';
}

/** Condición de una medición: distingue valor usable de ausencia o lectura inválida. */
export type MeasurementValidity = 'valid' | 'missing' | 'invalid';

export interface GeoPosition {
  latitude: number;
  longitude: number;
}

/** Lectura sintética de un parámetro del escenario, con etiqueta/unidad/validez. */
export interface MeasurementReading {
  key: string;
  label: string;
  unit?: string;
  /** Presente sólo cuando `validity === 'valid'`. */
  value: number | null;
  validity: MeasurementValidity;
}

/**
 * Contenido canónico de una observación de recorrido (T2).
 * Una observación = una muestra de un rover en un momento de la secuencia.
 */
export interface RoverSamplePayload {
  kind: 'rover_sample';
  provenance: Extract<DataProvenance, 'synthetic'>;
  roverId: string;
  roverLabel: string;
  position: GeoPosition;
  batteryPercent: number;
  roverStatus: 'active' | 'idle' | 'offline';
  measurements: MeasurementReading[];
  /** Instantánea del reloj simulado de la misión (ISO-8601). */
  simulatedAt: string;
  /** Paso de misión (0-based) del que proviene esta muestra. */
  stepIndex: number;
  /**
   * true si la plataforma la recibió tras un corte (buffer de la fuente).
   * No se infiere de capturasimulada ≠ recepción de pared: son relojes distintos.
   */
  delayedDelivery?: boolean;
}

export interface MissionObservation {
  observationId: string;
  runId: RunId;
  sequence: number;
  roverId: string;
  capturedAt: string;
  receivedAt: string;
  /**
   * true si se entregó después de un corte de comunicación.
   * Distinto de comparar `capturedAt` (reloj simulado) con `receivedAt` (pared).
   */
  delayedDelivery: boolean;
  payload: RoverSamplePayload;
}

/** Progreso confirmado en D1 (cursor canónico, no interpolación visual). */
export interface MissionRunProgress {
  runId: RunId;
  status: MissionRunStatus;
  /** Última secuencia persistida; 0 si aún no hay observaciones. */
  confirmedSequence: number;
  /** Cantidad total de secuencias del escenario (rovers × pasos). */
  totalSequences: number;
  observations: MissionObservation[];
}

export interface MissionRunSummary {
  runId: RunId;
  status: MissionRunStatus;
}

/**
 * Estado del enlace de la fuente rover con la plataforma.
 * El corte es del rover, no una caída de toda la plataforma (ADR-0005 / T4).
 */
export type RoverLinkStatus = 'connected' | 'disconnected';

/** Última ubicación conocida recibida por la plataforma para un T.A.T.U. */
export interface LastKnownRoverFix {
  roverId: string;
  roverLabel: string;
  position: GeoPosition;
  /** Momento de captura en la fuente (ISO). */
  capturedAt: string;
  /** Momento de recepción en la plataforma (ISO). */
  receivedAt: string;
  sequence: number;
}

/**
 * Vista pública del enlace rover↔plataforma.
 * Durante un corte: desconexión + antigüedad de la última información recibida.
 * `pendingCaptureCount` cuenta capturas de la fuente aún no recibidas (sin exponer su contenido).
 */
export interface MissionLinkState {
  status: RoverLinkStatus;
  /** Última recepción confirmada por la plataforma; null si aún no hubo. */
  lastReceivedAt: string | null;
  /**
   * Antigüedad en ms de la última recepción respecto del reloj de pared.
   * Presente cuando hay `lastReceivedAt` (útil durante el corte).
   */
  lastReceivedAgeMs: number | null;
  /** Última ubicación conocida por rover, sólo con datos ya recibidos. */
  lastKnownByRover: LastKnownRoverFix[];
  /** Capturas en la fuente simulada todavía no recibidas por la plataforma. */
  pendingCaptureCount: number;
  /** Secuencia capturada en fuente (puede adelantar a confirmedSequence durante un corte). */
  sourceSequence: number;
}

/**
 * Parámetros meteorológicos POWER usados en la demo (comunidad AG).
 * No son mediciones del T.A.T.U. ni umbrales de intervención.
 */
export type PowerParameterKey = 'T2M' | 'RH2M' | 'WS2M' | 'PRECTOTCORR';

export interface PowerParameterDescriptor {
  key: PowerParameterKey;
  label: string;
  /** Unidad reportada por POWER / comunidad AG. */
  unit: string;
}

/**
 * Estado de la consulta/persistencia del contexto externo.
 * `absent` = respuesta sin datos meteorológicos usables (sin contexto); nunca equivale a ready.
 */
export type PowerContextStatus =
  | 'ready'
  | 'absent'
  | 'unavailable'
  | 'provider_error'
  | 'rate_limited';

/**
 * Lectura diaria de un parámetro POWER.
 * `missing` conserva fill (−999) o ausencia; `invalid` valores fuera de rango físico.
 * Nunca se sustituye por ceros inventados ni se presenta fill como válido.
 */
export interface PowerDailyReading {
  key: PowerParameterKey;
  label: string;
  unit: string;
  value: number | null;
  validity: Extract<MeasurementValidity, 'valid' | 'missing' | 'invalid'>;
}

/** Día de la serie regional (fecha en el estándar temporal declarado). */
export interface PowerDailyPoint {
  /** Fecha `YYYYMMDD` tal como la entrega POWER. */
  dateKey: string;
  /** Fecha ISO `YYYY-MM-DD` del mismo día. */
  date: string;
  readings: PowerDailyReading[];
}

/**
 * Antecedente meteorológico regional real (NASA POWER) para la zona/período del escenario.
 * Procedencia `external_power`: no es telemetría del rover, ni pronóstico, ni diagnóstico.
 */
export interface PowerRegionalContext {
  contextId: string;
  provenance: Extract<DataProvenance, 'external_power'>;
  status: PowerContextStatus;
  /** Identidad del servicio consultado (p. ej. POWER Daily API). */
  provider: string;
  /** Versión de API cuando el proveedor la informa; null si no hubo respuesta usable. */
  apiVersion: string | null;
  /** Fuentes meteorológicas declaradas (p. ej. MERRA2, GEOSIT). */
  sources: string[];
  community: 'AG';
  timeStandard: 'LST' | 'UTC';
  /**
   * Escala espacial nativa del producto meteorológico POWER (celda regional).
   * No equivale a una estación del lote.
   */
  spatialScale: string;
  zone: ScenarioZone;
  period: ScenarioPeriod;
  parameters: PowerParameterDescriptor[];
  /** Serie diaria; vacía si el estado no es `ready`. */
  series: PowerDailyPoint[];
  /** Momento en que Agrover obtuvo o reutilizó este contexto (ISO). */
  queriedAt: string;
  /** URL de la consulta POWER (sin credenciales; el endpoint es público). */
  requestUrl: string | null;
  /**
   * Aviso contractual: distingue antecedentes regionales de mediciones sintéticas
   * y niega uso como pronóstico o diagnóstico de plaga.
   */
  presentationNote: string;
  /** Detalle de fallo o indisponibilidad; null cuando `status === 'ready'`. */
  error: { code: string; message: string } | null;
}

export interface GetPowerContextResponse {
  runId: RunId;
  power: PowerRegionalContext;
}

/**
 * Frontera explícita de consulta para consumidores de IA (RoVertito u otros).
 * Sólo incluye lo ya recibido por la plataforma; nunca capturas pendientes del rover.
 * El contexto POWER es regional real y queda referenciado cuando la ejecución lo tiene.
 */
export interface MissionAvailableContext {
  runId: RunId;
  availability: 'platform_received_only';
  /** Estado canónico de la ejecución (mismo que GET /runs/:runId). */
  runStatus: MissionRunStatus;
  link: MissionLinkState;
  confirmedSequence: number;
  totalSequences: number | null;
  observationIds: string[];
  noticeIds: string[];
  /** Contexto POWER de la ejecución, o null si aún no se adjuntó / no está disponible. */
  power: PowerRegionalContext | null;
  /**
   * Nota contractual: qué puede usarse como contexto y qué queda fuera
   * mientras el rover no haya entregado capturas pendientes.
   */
  note: string;
}

/** Vista pública de una ejecución: identidad, estado, escenario, rovers y cursor. */
export interface MissionRunDetail {
  runId: RunId;
  status: MissionRunStatus;
  scenario: ScenarioContext;
  rovers: RepresentedRover[];
  /** Cursor canónico confirmado en D1. */
  confirmedSequence: number;
  /** Total de secuencias planificadas; null mientras la ejecución no arrancó. */
  totalSequences: number | null;
  /** Enlace rover↔plataforma (corte/recuperación). */
  link: MissionLinkState;
  createdAt: string;
  updatedAt: string;
}

export interface CreateMissionRunRequest {
  /** Clave de escenario; por defecto el escenario de demostración del servidor. */
  scenarioKey?: string;
}

export type CreateMissionRunResponse = MissionRunDetail;

export type StartMissionRunResponse = MissionRunDetail;

export interface ListObservationsResponse {
  runId: RunId;
  confirmedSequence: number;
  totalSequences: number | null;
  /** Enlace al momento de la consulta (sólo datos recibidos en `observations`). */
  link: MissionLinkState;
  observations: MissionObservation[];
}

/**
 * Destinatario del aviso según ADR-0003 / ADR-0004.
 * No implica un sistema comercial de gestión de usuarios: una persona puede ver ambos.
 */
export type NoticeRecipient = 'agronomist' | 'operations';

/**
 * Tipos de aviso de la demo (T3).
 * `visible_damage_indication` = indicio de daño visible para revisión (no diagnóstico).
 * `technical_contingency` = contingencia técnica de flota.
 */
export type MissionNoticeKind = 'visible_damage_indication' | 'technical_contingency';

/** Referencia canónica a evidencia; el binario vive en R2 (o fallback curado). */
export interface EvidenceReference {
  /** Identidad canónica de la evidencia (estable entre consultas). */
  evidenceId: string;
  /** Clave de objeto R2; D1 sólo guarda la referencia. */
  objectKey: string;
  contentType: string;
  provenance: Extract<DataProvenance, 'synthetic'>;
  caption: string;
  /** Procedencia explícita del archivo ilustrativo. */
  sourceNote: string;
  /** URL relativa de la API para servir el archivo por su referencia. */
  contentPath: string;
}

/**
 * Medición asociada a un aviso.
 * Conserva su propio tiempo/punto/validez; no implica simultaneidad con la imagen.
 */
export interface AssociatedMeasurement {
  observationId: string;
  measurementKey: string;
  label: string;
  unit?: string;
  value: number | null;
  validity: MeasurementValidity;
  capturedAt: string;
  position: GeoPosition;
}

/** Efecto de una contingencia sobre el servicio de monitoreo. */
export interface ServiceEffect {
  kind: 'pending_sector' | 'reduced_coverage' | 'none';
  summary: string;
  /** Sector que queda pendiente de inspección, si aplica. */
  pendingSectorLabel?: string;
}

/**
 * Aviso canónico (hallazgo agronómico o contingencia técnica).
 * Persistido en D1; el DO no es otra fuente editable.
 */
export interface MissionNotice {
  noticeId: string;
  runId: RunId;
  kind: MissionNoticeKind;
  recipient: NoticeRecipient;
  title: string;
  /** Motivo de alerta; no sustituye la validación del agrónomo. */
  alertReason: string;
  /**
   * Aclara que el aviso no es un diagnóstico de campo ni identificación de especie
   * (hallazgos) o que es un evento operativo (contingencias).
   */
  presentationNote: string;
  roverId: string;
  roverLabel: string;
  position: GeoPosition;
  /** Instantánea del reloj simulado en la que ocurre el aviso (captura). */
  occurredAt: string;
  /** Momento de recepción en la plataforma. */
  createdAt: string;
  /**
   * true si el aviso se entregó tras un corte (misma semántica que observaciones).
   * No se infiere comparando occurredAt (simulado) con createdAt (pared).
   */
  delayedDelivery: boolean;
  observationId: string | null;
  evidence: EvidenceReference | null;
  associatedMeasurements: AssociatedMeasurement[];
  /**
   * Aviso explícito: las mediciones asociadas no se presentan como simultáneas
   * ni con precisión inexistente respecto de la evidencia visual.
   */
  measurementsAssociationNote: string;
  /** Presente en contingencias técnicas; null en hallazgos agronómicos. */
  serviceEffect: ServiceEffect | null;
}

export interface ListNoticesResponse {
  runId: RunId;
  /** Enlace al momento de la consulta (avisos = sólo los recibidos). */
  link: MissionLinkState;
  notices: MissionNotice[];
}

/** Consumo de tokens registrado para evaluar costo/calidad (ADR-0007). */
export interface AiTokenUsage {
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
}

/**
 * Estado de un análisis automático de evento (T7 / #10).
 * Distinto del chat: se dispara ante avisos relevantes, no ante telemetría rutinaria.
 */
export type EventAnalysisStatus = 'pending' | 'running' | 'complete' | 'failed';

/**
 * Interpretación de RoVertito asociada a un aviso (hallazgo/contingencia).
 * No sustituye la evidencia original ni crea mediciones nuevas.
 */
export interface EventAnalysis {
  analysisId: string;
  runId: RunId;
  noticeId: string;
  status: EventAnalysisStatus;
  content: string;
  provenance: Extract<DataProvenance, 'ai_interpretation'> | null;
  model: string | null;
  usage: AiTokenUsage | null;
  error: { code: string; message: string } | null;
  /** Contexto POWER referenciado al encolar (si la ejecución lo tenía). */
  powerContextId: string | null;
  /** Observación del aviso al encolar. */
  observationId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListEventAnalysesResponse {
  runId: RunId;
  openaiConfigured: boolean;
  analyses: EventAnalysis[];
}

export interface GetEventAnalysisResponse {
  analysis: EventAnalysis;
  openaiConfigured: boolean;
}

/**
 * Mensajes del coordinador hacia el dashboard (WebSocket).
 * Las novedades históricas se emiten sólo después de persistirlas en D1.
 */
export type MissionWsServerMessage =
  | {
      type: 'snapshot';
      runId: RunId;
      status: MissionRunStatus;
      confirmedSequence: number;
      totalSequences: number | null;
      link: MissionLinkState;
      observations: MissionObservation[];
      notices: MissionNotice[];
      /** Análisis asociados a avisos ya recibidos (recuperación al reconectar). */
      analyses?: EventAnalysis[];
    }
  | {
      type: 'observation';
      observation: MissionObservation;
    }
  | {
      type: 'notice';
      notice: MissionNotice;
    }
  | {
      type: 'analysis';
      analysis: EventAnalysis;
    }
  | {
      type: 'link';
      runId: RunId;
      link: MissionLinkState;
    }
  | {
      type: 'status';
      runId: RunId;
      status: MissionRunStatus;
      confirmedSequence: number;
      totalSequences: number | null;
      link: MissionLinkState;
    }
  | {
      type: 'error';
      code: string;
      message: string;
    };

/** Mensajes del cliente al coordinador (opcional; el snapshot inicial basta para T2). */
export type MissionWsClientMessage = {
  type: 'hello';
  /** Si se indica, el snapshot puede omitir secuencias ≤ afterSequence. */
  afterSequence?: number;
};

export interface ApiErrorBody {
  error: string;
  code?: string;
}

/**
 * Canal de conversación. Misma fuente de verdad de la ejecución; hilos distintos.
 * `whatsapp_simulated` es la experiencia demostrativa dentro del dashboard (T8 / #11),
 * sin número, webhook, Kapso ni entrega real.
 */
export type ConversationChannel = 'dashboard' | 'whatsapp_simulated';

/** Estado de un mensaje asistente (persistido; no promete reanudar cada chunk). */
export type ConversationMessageStatus =
  | 'complete'
  | 'streaming'
  | 'failed'
  | 'interrupted';

export type ConversationMessageRole = 'user' | 'assistant' | 'system';

export interface ConversationMessage {
  messageId: string;
  conversationId: string;
  role: ConversationMessageRole;
  content: string;
  status: ConversationMessageStatus;
  /** Las respuestas del asistente son interpretación, no mediciones nuevas. */
  provenance: Extract<DataProvenance, 'ai_interpretation'> | null;
  model: string | null;
  usage: AiTokenUsage | null;
  error: { code: string; message: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface MissionConversation {
  conversationId: string;
  runId: RunId;
  channel: ConversationChannel;
  createdAt: string;
  updatedAt: string;
  messages: ConversationMessage[];
}

export interface GetMissionConversationResponse {
  conversation: MissionConversation;
  /** Indica si el Worker tiene `OPENAI_API_KEY`; sin ella el chat degrada con claridad. */
  openaiConfigured: boolean;
  /** Modelo configurado actualmente (p. ej. gpt-6-luna). */
  model: string;
}

export interface PostConversationMessageRequest {
  /** Texto de la consulta del usuario. */
  content: string;
  /**
   * Canal del hilo. Por defecto `dashboard`.
   * También puede indicarse con `?channel=` en la URL.
   */
  channel?: ConversationChannel;
}

/**
 * Evento SSE propio de Agrover (además de los chunks de TanStack AI).
 * Permite a la UI asociar el stream a la conversación persistida.
 */
export type RoveritoSseEvent =
  | {
      type: 'rovertito.meta';
      conversationId: string;
      userMessageId: string;
      assistantMessageId: string;
      model: string;
    }
  | {
      type: 'rovertito.status';
      status: ConversationMessageStatus;
      usage?: AiTokenUsage | null;
      error?: { code: string; message: string } | null;
    };

/** Cursor de enlace para ordenar por secuencia (fuente, luego confirmados). */
export function linkCursor(link: MissionLinkState): { source: number; confirmed: number } {
  return {
    source: link.sourceSequence,
    confirmed: Math.max(0, link.sourceSequence - link.pendingCaptureCount),
  };
}

/**
 * Watermark de metadata de enlace en el cliente WS.
 * Sólo acepta link con secuencia estrictamente mayor; en empate preserva el estado vivo
 * (un start repetido o snapshot viejo no debe borrar recepción/ubicación).
 */
export function shouldReplaceLink(
  current: MissionLinkState | null,
  incoming: MissionLinkState | null | undefined,
): boolean {
  if (!incoming) {
    return false;
  }
  if (!current) {
    return true;
  }

  const currentCursor = linkCursor(current);
  const incomingCursor = linkCursor(incoming);

  if (incomingCursor.source !== currentCursor.source) {
    return incomingCursor.source > currentCursor.source;
  }
  if (incomingCursor.confirmed !== currentCursor.confirmed) {
    return incomingCursor.confirmed > currentCursor.confirmed;
  }

  // Misma secuencia: conservar el estado vivo existente.
  return false;
}

/**
 * Progreso monotónico del estado de misión.
 * Las observaciones pueden adelantar `confirmedSequence` sin tocar el status;
 * un `pending` atrasado no debe pisar `running`/`completed` por watermark de secuencia.
 */
export function missionStatusRank(status: MissionRunStatus): number {
  switch (status) {
    case 'pending':
      return 0;
    case 'paused':
      return 1;
    case 'running':
      return 2;
    case 'completed':
    case 'failed':
      return 3;
    default:
      return 0;
  }
}

/** Conserva el status más avanzado (útil al fusionar HTTP start con emits WS). */
export function mergeMissionStatus(
  current: MissionRunStatus | null,
  incoming: MissionRunStatus | null | undefined,
): MissionRunStatus | null {
  if (incoming == null) {
    return current;
  }
  if (current == null) {
    return incoming;
  }
  return missionStatusRank(incoming) >= missionStatusRank(current) ? incoming : current;
}

/**
 * Aplica status con avance monotónico.
 * - Nunca regresiona (p. ej. pending no pisa running aunque traiga más secuencia).
 * - Un avance (pending→running→completed) se acepta aunque las observaciones
 *   hayan adelantado el watermark de secuencia.
 * - En el mismo rango, sólo si la secuencia entrante no es anterior.
 */
export function shouldReplaceStatus(
  currentConfirmed: number,
  currentStatus: MissionRunStatus | null,
  incomingConfirmed: number,
  incomingStatus: MissionRunStatus,
): boolean {
  if (currentStatus == null) {
    return true;
  }

  const currentRank = missionStatusRank(currentStatus);
  const incomingRank = missionStatusRank(incomingStatus);

  if (incomingRank < currentRank) {
    return false;
  }
  if (incomingRank > currentRank) {
    return true;
  }

  if (incomingConfirmed < currentConfirmed) {
    return false;
  }
  if (incomingConfirmed > currentConfirmed) {
    return true;
  }
  return false;
}

/**
 * ¿El snapshot trae metadata (status/link) anterior al estado vivo?
 * Orden: confirmedSequence; si hay link, también su cursor de fuente/confirmados.
 */
export function isSnapshotMetaStale(
  current: {
    confirmedSequence: number;
    link: MissionLinkState | null;
  },
  snapshot: {
    confirmedSequence: number;
    link: MissionLinkState | null | undefined;
  },
): boolean {
  if (snapshot.confirmedSequence < current.confirmedSequence) {
    return true;
  }
  if (!current.link || !snapshot.link) {
    return false;
  }
  const currentCursor = linkCursor(current.link);
  const snapshotCursor = linkCursor(snapshot.link);
  if (snapshotCursor.source < currentCursor.source) {
    return true;
  }
  if (
    snapshotCursor.source === currentCursor.source &&
    snapshotCursor.confirmed < currentCursor.confirmed
  ) {
    return true;
  }
  return false;
}

/** Estado vivo acumulado por el cliente WS (sin el flag connected del socket). */
export interface MissionLiveReduceState {
  status: MissionRunStatus | null;
  confirmedSequence: number;
  totalSequences: number | null;
  observations: MissionObservation[];
  notices: MissionNotice[];
  analyses: EventAnalysis[];
  link: MissionLinkState | null;
}

function mergeLiveObservations(
  current: MissionObservation[],
  incoming: MissionObservation[],
): MissionObservation[] {
  const bySequence = new Map<number, MissionObservation>();
  for (const observation of current) {
    bySequence.set(observation.sequence, observation);
  }
  for (const observation of incoming) {
    bySequence.set(observation.sequence, observation);
  }
  return [...bySequence.values()].sort((a, b) => a.sequence - b.sequence);
}

function mergeLiveNotices(
  current: MissionNotice[],
  incoming: MissionNotice[],
): MissionNotice[] {
  const byId = new Map<string, MissionNotice>();
  for (const notice of current) {
    byId.set(notice.noticeId, notice);
  }
  for (const notice of incoming) {
    byId.set(notice.noticeId, notice);
  }
  return [...byId.values()].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
}

function mergeLiveAnalyses(
  current: EventAnalysis[],
  incoming: EventAnalysis[],
): EventAnalysis[] {
  const byNotice = new Map<string, EventAnalysis>();
  for (const analysis of [...current, ...incoming]) {
    const previous = byNotice.get(analysis.noticeId);
    if (!previous || previous.updatedAt <= analysis.updatedAt) {
      byNotice.set(analysis.noticeId, analysis);
    }
  }
  return [...byNotice.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function createEmptyMissionLiveState(): MissionLiveReduceState {
  return {
    status: null,
    confirmedSequence: 0,
    totalSequences: null,
    observations: [],
    notices: [],
    analyses: [],
    link: null,
  };
}

/**
 * Aplica un mensaje WS al estado vivo.
 * - Observaciones/avisos/análisis: merge por identidad (filtrados por runId).
 * - Link/status: watermark por secuencia; start repetido o snapshot viejo no pisan.
 */
export function reduceMissionLiveMessage(
  state: MissionLiveReduceState,
  message: MissionWsServerMessage,
  runId: string,
): MissionLiveReduceState {
  if (message.type === 'snapshot') {
    const next: MissionLiveReduceState = {
      ...state,
      observations: mergeLiveObservations(
        state.observations,
        message.observations.filter((item) => item.runId === runId),
      ),
      notices: mergeLiveNotices(
        state.notices,
        (message.notices ?? []).filter((item) => item.runId === runId),
      ),
      analyses: mergeLiveAnalyses(
        state.analyses,
        (message.analyses ?? []).filter((item) => item.runId === runId),
      ),
      confirmedSequence: Math.max(state.confirmedSequence, message.confirmedSequence),
      totalSequences: message.totalSequences ?? state.totalSequences,
    };

    if (
      !isSnapshotMetaStale(
        { confirmedSequence: state.confirmedSequence, link: state.link },
        { confirmedSequence: message.confirmedSequence, link: message.link },
      )
    ) {
      if (
        shouldReplaceStatus(
          state.confirmedSequence,
          state.status,
          message.confirmedSequence,
          message.status,
        )
      ) {
        next.status = message.status;
      }
      if (shouldReplaceLink(state.link, message.link)) {
        next.link = message.link;
      }
    }

    return next;
  }

  if (message.type === 'observation') {
    if (message.observation.runId !== runId) {
      return state;
    }
    return {
      ...state,
      observations: mergeLiveObservations(state.observations, [message.observation]),
      confirmedSequence: Math.max(state.confirmedSequence, message.observation.sequence),
    };
  }

  if (message.type === 'notice') {
    if (message.notice.runId !== runId) {
      return state;
    }
    return {
      ...state,
      notices: mergeLiveNotices(state.notices, [message.notice]),
    };
  }

  if (message.type === 'analysis') {
    if (message.analysis.runId !== runId) {
      return state;
    }
    return {
      ...state,
      analyses: mergeLiveAnalyses(state.analyses, [message.analysis]),
    };
  }

  if (message.type === 'link') {
    if (!shouldReplaceLink(state.link, message.link)) {
      return state;
    }
    return { ...state, link: message.link };
  }

  if (message.type === 'status') {
    const next: MissionLiveReduceState = {
      ...state,
      confirmedSequence: Math.max(state.confirmedSequence, message.confirmedSequence),
      totalSequences: message.totalSequences ?? state.totalSequences,
    };
    if (
      shouldReplaceStatus(
        state.confirmedSequence,
        state.status,
        message.confirmedSequence,
        message.status,
      )
    ) {
      next.status = message.status;
    }
    if (shouldReplaceLink(state.link, message.link)) {
      next.link = message.link;
    }
    return next;
  }

  return state;
}

