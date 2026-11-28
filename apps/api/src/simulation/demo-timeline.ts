import type {
  MeasurementReading,
  RepresentedRover,
  RoverSamplePayload,
  ScenarioContext,
} from '@agrover/contracts';

/** Cadencia de demostración: la alarma es una oportunidad de avance, no un tick exacto. */
export const DEMO_STEP_COUNT = 12;
export const DEMO_STEP_WALL_MS = 2_000;
/** Máximo de pasos de misión a recuperar por alarma ante atraso. */
export const DEMO_MAX_CATCH_UP_STEPS = 4;

export interface SimulationPlan {
  stepCount: number;
  stepWallMs: number;
  roverCount: number;
  totalSequences: number;
}

export function buildSimulationPlan(roverCount: number): SimulationPlan {
  return {
    stepCount: DEMO_STEP_COUNT,
    stepWallMs: DEMO_STEP_WALL_MS,
    roverCount,
    totalSequences: DEMO_STEP_COUNT * roverCount,
  };
}

/** Hash estable de la semilla → entero de 32 bits. */
export function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** PRNG determinista (Mulberry32). */
export function createRng(seed: string): () => number {
  let state = hashSeed(seed) || 1;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sequenceToStepRover(sequence: number, roverCount: number): {
  stepIndex: number;
  roverIndex: number;
} {
  const idx = sequence - 1;
  return {
    stepIndex: Math.floor(idx / roverCount),
    roverIndex: idx % roverCount,
  };
}

function measurementFor(
  parameter: ScenarioContext['parameters'][number],
  stepIndex: number,
  rng: () => number,
): MeasurementReading {
  // Patrones fijos + ruido determinista: demuestran valid/missing/invalid sin umbrales agronómicos.
  if (parameter.key === 'soil_moisture' && stepIndex % 5 === 4) {
    return {
      key: parameter.key,
      label: parameter.label,
      unit: parameter.unit,
      value: null,
      validity: 'missing',
    };
  }
  if (parameter.key === 'soil_ec' && stepIndex % 7 === 6) {
    return {
      key: parameter.key,
      label: parameter.label,
      unit: parameter.unit,
      value: null,
      validity: 'invalid',
    };
  }

  const ranges: Record<string, { base: number; span: number }> = {
    soil_moisture: { base: 28, span: 8 },
    soil_temperature: { base: 22, span: 4 },
    soil_ec: { base: 0.45, span: 0.2 },
  };
  const { base, span } = ranges[parameter.key] ?? { base: 1, span: 0.2 };
  const value = Number((base + (rng() - 0.5) * span + stepIndex * 0.05).toFixed(2));

  return {
    key: parameter.key,
    label: parameter.label,
    unit: parameter.unit,
    value,
    validity: 'valid',
  };
}

function positionFor(
  zone: ScenarioContext['zone'],
  roverIndex: number,
  stepIndex: number,
  stepCount: number,
  rng: () => number,
): { latitude: number; longitude: number } {
  const lane = (roverIndex - 0.5) * 0.00045;
  const progress = stepCount <= 1 ? 0 : stepIndex / (stepCount - 1);
  const along = (progress - 0.5) * 0.0018;
  const jitterLat = (rng() - 0.5) * 0.00004;
  const jitterLon = (rng() - 0.5) * 0.00004;
  return {
    latitude: Number((zone.latitude + along + jitterLat).toFixed(6)),
    longitude: Number((zone.longitude + lane + jitterLon).toFixed(6)),
  };
}

function moistureAtDepth(
  parameter: ScenarioContext['parameters'][number],
  depthCm: number,
  stepIndex: number,
  roverIndex: number,
  stepCount: number,
  rng: () => number,
): MeasurementReading {
  const identity = {
    key: parameter.key,
    label: parameter.label,
    unit: parameter.unit,
    depthCm,
  };

  // El hallazgo del paso 4 coincide con un punto sin lectura válida a ambas profundidades.
  if (stepIndex === 4 || (depthCm === 10 && stepIndex % 5 === 4)) {
    return { ...identity, value: null, validity: 'missing' };
  }
  if (depthCm === 20 && stepIndex === 7) {
    return { ...identity, value: null, validity: 'invalid' };
  }

  // Perfiles ilustrativos por posición en el recorrido y carril, con ruido reproducible.
  const progress = stepIndex / Math.max(1, stepCount - 1);
  const profile = depthCm === 10 ? 14 + 28 * progress : 38 - 16 * progress;
  const value = Number((profile + roverIndex * 4 + (rng() - 0.5) * 2).toFixed(2));
  return { ...identity, value, validity: 'valid' };
}

/**
 * Genera la muestra canónica para una secuencia (1-based).
 * Misma semilla + secuencia ⇒ mismo resultado (reproducible).
 */
export function generateRoverSample(args: {
  seed: string;
  sequence: number;
  scenario: ScenarioContext;
  rovers: RepresentedRover[];
  stepCount?: number;
}): RoverSamplePayload {
  const stepCount = args.stepCount ?? DEMO_STEP_COUNT;
  const { stepIndex, roverIndex } = sequenceToStepRover(args.sequence, args.rovers.length);
  const rover = args.rovers[roverIndex];
  if (!rover) {
    throw new Error(`Rover índice ${roverIndex} ausente`);
  }

  const rng = createRng(`${args.seed}:${args.sequence}`);
  const position = positionFor(args.scenario.zone, roverIndex, stepIndex, stepCount, rng);
  const batteryPercent = Math.max(12, Math.round(96 - stepIndex * 5 - roverIndex * 2 - rng() * 2));
  const measurements = args.scenario.parameters.map((parameter) => {
    // El formato de las lecturas lo decide el escenario persistido de la ejecución.
    if (parameter.key === 'soil_moisture' && parameter.depthCm !== undefined) {
      return moistureAtDepth(parameter, parameter.depthCm, stepIndex, roverIndex, stepCount, rng);
    }
    return measurementFor(parameter, stepIndex, rng);
  });

  const simulatedAt = new Date(Date.UTC(2025, 11, 1, 9, 0, 0) + stepIndex * 60_000).toISOString();

  return {
    kind: 'rover_sample',
    provenance: 'synthetic',
    roverId: rover.roverId,
    roverLabel: rover.label,
    position,
    batteryPercent,
    roverStatus: 'active',
    measurements,
    simulatedAt,
    stepIndex,
  };
}

/**
 * Secuencias que deberían existir dado el tiempo de pared desde el arranque.
 * No asume ticks exactos: un despertar tardío recupera el atraso en bloque.
 */
export function targetSequenceFromElapsed(args: {
  elapsedWallMs: number;
  stepWallMs: number;
  roverCount: number;
  totalSequences: number;
}): number {
  if (args.elapsedWallMs < 0) {
    return 0;
  }
  const stepsDue = Math.floor(args.elapsedWallMs / args.stepWallMs) + 1;
  const sequencesDue = stepsDue * args.roverCount;
  return Math.min(args.totalSequences, Math.max(0, sequencesDue));
}

export function nextSequencesToPersist(args: {
  confirmedSequence: number;
  targetSequence: number;
  roverCount: number;
  maxCatchUpSteps?: number;
}): number[] {
  const maxCatchUp = (args.maxCatchUpSteps ?? DEMO_MAX_CATCH_UP_STEPS) * args.roverCount;
  const end = Math.min(args.targetSequence, args.confirmedSequence + maxCatchUp);
  const sequences: number[] = [];
  for (let sequence = args.confirmedSequence + 1; sequence <= end; sequence += 1) {
    sequences.push(sequence);
  }
  return sequences;
}

export function observationIdFor(runId: string, sequence: number): string {
  return `obs:${runId}:${sequence}`;
}
