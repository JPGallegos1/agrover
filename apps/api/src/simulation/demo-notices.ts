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
import { DEMO_STEP_COUNT, sequenceToStepRover } from './demo-timeline';

/**
 * Paso de misión (0-based) en el que el guion emite el indicio de daño visible.
 * Coincide con el inicio del corte de comunicación (T4): se captura en fuente y
 * sólo aparece en consultas públicas tras la recuperación.
 */
export const DEMO_DAMAGE_STEP_INDEX = 3;
/** Paso de misión en el que el guion emite la contingencia técnica (post-recuperación). */
export const DEMO_CONTINGENCY_STEP_INDEX = 7;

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
    value: reading.value,
    validity: reading.validity,
    capturedAt,
    position: { ...payload.position },
  }));
}

function pendingSectorEffect(scenario: ScenarioContext): ServiceEffect {
  return {
    kind: 'pending_sector',
    summary:
      'Un sector del recorrido queda pendiente de inspección mientras se atiende la contingencia técnica.',
    pendingSectorLabel: `Sector norte del lote · ${scenario.zone.label}`,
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
  stepCount?: number;
  createdAtIso: string;
}): MissionNotice | null {
  const stepCount = args.stepCount ?? DEMO_STEP_COUNT;
  const { stepIndex, roverIndex } = sequenceToStepRover(args.sequence, args.rovers.length);
  const rover = args.rovers[roverIndex];
  if (!rover) {
    return null;
  }

  // Un solo rover por evento del guion: el primero en el paso, para no duplicar avisos.
  if (roverIndex !== 0) {
    return null;
  }

  const delayedDelivery = args.payload.delayedDelivery === true;

  if (stepIndex === DEMO_DAMAGE_STEP_INDEX) {
    const evidence = visibleDamageEvidenceReference();
    return {
      noticeId: noticeIdFor(args.runId, 'visible-damage-01'),
      runId: args.runId,
      kind: 'visible_damage_indication',
      recipient: recipientFor('visible_damage_indication'),
      title: 'Indicio de daño visible para revisión',
      alertReason:
        'Alteración foliar observable en el sector inspeccionado; se señala para revisión agronómica.',
      presentationNote:
        'Es un indicio de daño visible, no una identificación de especie ni un diagnóstico de infestación activa.',
      roverId: args.payload.roverId,
      roverLabel: args.payload.roverLabel,
      position: { ...args.payload.position },
      occurredAt: args.payload.simulatedAt,
      createdAt: args.createdAtIso,
      delayedDelivery,
      observationId: args.observationId,
      evidence,
      associatedMeasurements: associatedFromSample(
        args.observationId,
        args.payload,
        args.payload.simulatedAt,
      ),
      measurementsAssociationNote: MEASUREMENTS_ASSOCIATION_NOTE,
      serviceEffect: null,
    };
  }

  if (stepIndex === DEMO_CONTINGENCY_STEP_INDEX) {
    return {
      noticeId: noticeIdFor(args.runId, 'technical-contingency-01'),
      runId: args.runId,
      kind: 'technical_contingency',
      recipient: recipientFor('technical_contingency'),
      title: 'Contingencia técnica: tracción limitada',
      alertReason:
        'El T.A.T.U. reporta dificultad de avance en el tramo; requiere atención operativa de la flota.',
      presentationNote:
        'Aviso operativo de Agrover. No es un hallazgo agronómico ni un diagnóstico del cultivo.',
      roverId: args.payload.roverId,
      roverLabel: args.payload.roverLabel,
      position: { ...args.payload.position },
      occurredAt: args.payload.simulatedAt,
      createdAt: args.createdAtIso,
      delayedDelivery,
      observationId: args.observationId,
      evidence: null,
      associatedMeasurements: associatedFromSample(
        args.observationId,
        args.payload,
        args.payload.simulatedAt,
      ),
      measurementsAssociationNote: MEASUREMENTS_ASSOCIATION_NOTE,
      serviceEffect: pendingSectorEffect(args.scenario),
    };
  }

  // stepCount se documenta para dejar claro que el guion depende del plan de misión.
  void stepCount;
  return null;
}
