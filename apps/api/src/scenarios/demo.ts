import type { RepresentedRover, ScenarioContext } from '@agrover/contracts';

/** Key of the demo scenario served by the API. */
export const DEMO_SCENARIO_KEY = 'demo-default';

/**
 * Illustrative synthetic scenario (configurable crop/stage/area/period).
 * Does not restrict the product to maize: the crop illustrates the multi-crop vision.
 */
export const DEMO_SCENARIO: ScenarioContext = {
  key: DEMO_SCENARIO_KEY,
  name: 'Demo scenario',
  provenance: 'synthetic',
  crop: 'Soybean',
  growthStage: 'Vegetative',
  zone: {
    label: 'Demo field — Santa Fe (Argentina)',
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
      label: 'Soil moisture',
      unit: '% vol',
      description: 'Synthetic measured context; not an intervention threshold.',
    },
    {
      key: 'soil_temperature',
      label: 'Soil temperature',
      unit: '°C',
      description: 'Synthetic point reading; does not replace the leaf microclimate.',
    },
    {
      key: 'soil_ec',
      label: 'Soil electrical conductivity',
      unit: 'dS/m',
      description: 'Synthetic quantity; does not diagnose salinity or fertility.',
    },
  ],
  notes:
    'Synthetic data for the demo. The crop illustrates one scenario; Agrover retains a multi-crop vision.',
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
