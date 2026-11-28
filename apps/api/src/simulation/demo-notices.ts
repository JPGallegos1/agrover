import type {
  AssociatedMeasurement,
  MissionNotice,
  MissionNoticeKind,
  NoticeRecipient,
  RepresentedRover,
  RoverSamplePayload,
  ScenarioContext,
  ServiceEffect,
} from '@agrover/contracts';

import { visibleDamageEvidenceReference } from '../evidence/catalog';
import { sequenceToStepRover } from './demo-timeline';

/**
 * Paso de misión (0-based) del indicio de daño visible.
 * Coincide con `soil_moisture` missing (`step % 5 === 4`) para ejercitar asociaciones no válidas.
 * También cae dentro de la ventana de corte T4 (pasos 3–5).
 */
export const DEMO_DAMAGE_STEP_INDEX = 4;
/**
 * Paso de la contingencia técnica.
 * Coincide con `soil_ec` invalid (`step % 7 === 6`).
 * Queda justo después de la recuperación del enlace (paso 6).
 */
export const DEMO_CONTINGENCY_STEP_INDEX = 6;

const MEASUREMENTS_ASSOCIATION_NOTE =
  'Las mediciones asociadas conservan su propio momento, punto y validez; no se presentan como simultáneas ni con la misma precisión que la evidencia visual.';

export function noticeIdFor(runId: string, scriptKey: string): string {
  return `notice:${runId}:${scriptKey}`;
}

function recipientFor(kind: MissionNoticeKind): NoticeRecipient {
  return kind === 'visible_damage_indication' ? 'agronomist' : 'operations';
}

function associatedFromSample(
  observationId: string,
  payload: RoverSamplePayload,
  capturedAt: string,
): AssociatedMeasurement[] {
  return payload.measurements.map((reading) => ({
    observationId,
    measurementKey: reading.key,
    label: reading.label,
    unit: reading.unit,
    depthCm: reading.depthCm,
    value: reading.value,
    validity: reading.validity,
    capturedAt,
    position: { ...payload.position },
  }));
}

/**
 * Una lectura de un paso anterior del mismo rover: mismo aviso, otro momento/punto.
 * Demuestra que la asociación no implica simultaneidad con la evidencia actual.
 */
function associatedReadingFromPrior(
  observationId: string,
  payload: RoverSamplePayload,
): AssociatedMeasurement | null {
  const reading =
    payload.measurements.find((item) => item.validity === 'valid') ?? payload.measurements[0];
  if (!reading) {
    return null;
  }
  return {
    observationId,
    measurementKey: reading.key,
    label: reading.label,
    unit: reading.unit,
    depthCm: reading.depthCm,
    value: reading.value,
    validity: reading.validity,
    capturedAt: payload.simulatedAt,
    position: { ...payload.position },
  };
}

function pendingSectorEffect(scenario: ScenarioContext): ServiceEffect {
  return {
    kind: 'pending_sector',
    summary:
      'Un sector del recorrido queda pendiente de inspección mientras se atiende la contingencia técnica.',
    pendingSectorLabel: `Sector norte del lote · ${scenario.zone.label}`,
  };
}

function baseNoticeFields(args: {
  runId: string;
  observationId: string;
  payload: RoverSamplePayload;
  createdAtIso: string;
  priorAssociation?: {
    observationId: string;
    payload: RoverSamplePayload;
  } | null;
}): Pick<
  MissionNotice,
  | 'runId'
  | 'roverId'
  | 'roverLabel'
  | 'position'
  | 'occurredAt'
  | 'createdAt'
  | 'delayedDelivery'
  | 'observationId'
  | 'associatedMeasurements'
  | 'measurementsAssociationNote'
> {
  const associatedMeasurements = associatedFromSample(
    args.observationId,
    args.payload,
    args.payload.simulatedAt,
  );
  if (args.priorAssociation) {
    const priorReading = associatedReadingFromPrior(
      args.priorAssociation.observationId,
      args.priorAssociation.payload,
    );
    if (priorReading) {
      associatedMeasurements.push(priorReading);
    }
  }

  return {
    runId: args.runId,
    roverId: args.payload.roverId,
    roverLabel: args.payload.roverLabel,
    position: { ...args.payload.position },
    occurredAt: args.payload.simulatedAt,
    createdAt: args.createdAtIso,
    delayedDelivery: args.payload.delayedDelivery === true,
    observationId: args.observationId,
    associatedMeasurements,
    measurementsAssociationNote: MEASUREMENTS_ASSOCIATION_NOTE,
  };
}

/**
 * Decide si, al persistir una secuencia, el guion demo debe emitir un aviso.
 * Misma semilla/secuencia ⇒ mismo aviso (reproducible).
 */
export function scriptedNoticeForSequence(args: {
  runId: string;
  sequence: number;
  observationId: string;
  payload: RoverSamplePayload;
  scenario: ScenarioContext;
  rovers: RepresentedRover[];
  createdAtIso: string;
  /** Observación previa del mismo rover (otro paso): asociación sin simultaneidad. */
  priorAssociation?: {
    observationId: string;
    payload: RoverSamplePayload;
  } | null;
}): MissionNotice | null {
  const { stepIndex, roverIndex } = sequenceToStepRover(args.sequence, args.rovers.length);
  const rover = args.rovers[roverIndex];
  if (!rover) {
    return null;
  }

  // Un solo rover por evento del guion: el primero en el paso, para no duplicar avisos.
  if (roverIndex !== 0) {
    return null;
  }

  const shared = baseNoticeFields(args);

  if (stepIndex === DEMO_DAMAGE_STEP_INDEX) {
    return {
      ...shared,
      noticeId: noticeIdFor(args.runId, 'visible-damage-01'),
      kind: 'visible_damage_indication',
      recipient: recipientFor('visible_damage_indication'),
      title: 'Indicio de daño visible para revisión',
      alertReason:
        'Alteración foliar observable en el sector inspeccionado; se señala para revisión agronómica.',
      presentationNote:
        'Es un indicio de daño visible, no una identificación de especie ni un diagnóstico de infestación activa.',
      evidence: visibleDamageEvidenceReference(),
      serviceEffect: null,
    };
  }

  if (stepIndex === DEMO_CONTINGENCY_STEP_INDEX) {
    return {
      ...shared,
      noticeId: noticeIdFor(args.runId, 'technical-contingency-01'),
      kind: 'technical_contingency',
      recipient: recipientFor('technical_contingency'),
      title: 'Contingencia técnica: tracción limitada',
      alertReason:
        'El T.A.T.U. reporta dificultad de avance en el tramo; requiere atención operativa de la flota.',
      presentationNote:
        'Aviso operativo de Agrover. No es un hallazgo agronómico ni un diagnóstico del cultivo.',
      evidence: null,
      serviceEffect: pendingSectorEffect(args.scenario),
    };
  }

  return null;
}
