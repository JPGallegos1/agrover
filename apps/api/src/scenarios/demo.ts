import type { RepresentedRover, ScenarioContext } from '@agrover/contracts';

/** Clave del escenario de demostración servido por la API. */
export const DEMO_SCENARIO_KEY = 'demo-default';

/**
 * Escenario sintético ilustrativo (cultivo/estadio/zona/período parametrizables).
 * No fija el producto a maíz: el cultivo es un ejemplo dentro de la visión multicultivo.
 */
export const DEMO_SCENARIO: ScenarioContext = {
  key: DEMO_SCENARIO_KEY,
  name: 'Escenario de demostración',
  provenance: 'synthetic',
  crop: 'Soja',
  growthStage: 'Vegetativo',
  zone: {
    label: 'Lote demostrativo — Santa Fe (Argentina)',
    latitude: -32.9442,
    longitude: -60.6505,
  },
  period: {
    startDate: '2025-12-01',
    endDate: '2025-12-15',
  },
  parameters: [
    {
      key: 'soil_moisture',
      label: 'Humedad del suelo',
      unit: '% vol',
      depthCm: 10,
      description: 'Lectura sintética a profundidad nominal; no es umbral de intervención.',
    },
    {
      key: 'soil_moisture',
      label: 'Humedad del suelo',
      unit: '% vol',
      depthCm: 20,
      description: 'Contexto medido sintético; no es umbral de intervención.',
    },
    {
      key: 'soil_temperature',
      label: 'Temperatura del suelo',
      unit: '°C',
      description: 'Lectura sintética de punto; no sustituye el microclima foliar.',
    },
    {
      key: 'soil_ec',
      label: 'Conductividad eléctrica del suelo',
      unit: 'dS/m',
      description: 'Magnitud sintética; no diagnostica salinidad ni fertilidad.',
    },
  ],
  notes:
    'Datos de procedencia sintética para la demo. El cultivo ilustra un escenario; Agrover conserva visión multicultivo.',
};

export const DEMO_ROVERS: RepresentedRover[] = [
  { roverId: 'tatu-01', label: 'T.A.T.U.-01', status: 'ready' },
  { roverId: 'tatu-02', label: 'T.A.T.U.-02', status: 'ready' },
];

export function resolveScenario(scenarioKey: string | undefined): {
  scenario: ScenarioContext;
  rovers: RepresentedRover[];
} | null {
  const key = scenarioKey?.trim() || DEMO_SCENARIO_KEY;
  if (key !== DEMO_SCENARIO_KEY) {
    return null;
  }
  return {
    scenario: DEMO_SCENARIO,
    rovers: DEMO_ROVERS,
  };
}
