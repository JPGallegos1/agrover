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
}

export interface MissionObservation {
  observationId: string;
  runId: RunId;
  sequence: number;
  roverId: string;
  capturedAt: string;
  receivedAt: string;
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
  /** Instantánea del reloj simulado en la que ocurre el aviso. */
  occurredAt: string;
  createdAt: string;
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
  notices: MissionNotice[];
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
      observations: MissionObservation[];
      notices: MissionNotice[];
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
      type: 'status';
      runId: RunId;
      status: MissionRunStatus;
      confirmedSequence: number;
      totalSequences: number | null;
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
