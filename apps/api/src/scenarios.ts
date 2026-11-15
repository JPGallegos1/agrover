import type { RoverSummary, ScenarioContext } from '@agrover/contracts';

export interface ScenarioDefinition {
  context: ScenarioContext;
  rovers: RoverSummary[];
}

/**
 * Catálogo de escenarios de demostración. Las claves son versionadas: cambiar el contenido
 * de un escenario implica una clave nueva para no alterar ejecuciones ya registradas.
 * El cultivo inicial es un candidato documentado en docs/research/escenarios-agronomicos-iniciales.md,
 * no una elección definitiva ni una limitación del producto.
 */
const scenarios: ScenarioDefinition[] = [
  {
    context: {
      scenarioKey: 'demo-sintetico-v1',
      title: 'Escenario sintético de demostración',
      provenance: 'synthetic',
      provenanceNote:
        'Datos de misión simulados para la demo; no provienen de un rover físico ni de mediciones de campo.',
      crop: 'Maíz',
      cropStage: 'Vegetativo temprano (V2–V4, candidato)',
      monitoringTarget: 'Indicio de daño visible: raspado foliar',
      zone: {
        name: 'Marcos Juárez, Córdoba (zona de referencia)',
        latitude: -32.69,
        longitude: -62.1,
      },
      period: {
        start: '2025-12-15',
        end: '2025-12-29',
      },
      parameters: [
        {
          key: 'soil_moisture',
          label: 'Humedad del suelo',
          unit: null,
          note: 'Magnitud, medio y unidad por definir con el equipo.',
        },
        {
          key: 'soil_temperature',
          label: 'Temperatura del suelo',
          unit: null,
          note: 'Profundidad y unidad por definir con el equipo.',
        },
        {
          key: 'soil_conductivity',
          label: 'Conductividad eléctrica del suelo',
          unit: null,
          note: 'Método y unidad por definir; no se usa para diagnóstico.',
        },
      ],
    },
    rovers: [
      { roverId: 'tatu-01', name: 'T.A.T.U. 01' },
      { roverId: 'tatu-02', name: 'T.A.T.U. 02' },
    ],
  },
];

export const DEFAULT_SCENARIO_KEY = 'demo-sintetico-v1';

export function listScenarios(): ScenarioDefinition[] {
  return scenarios;
}

export function findScenario(scenarioKey: string): ScenarioDefinition | undefined {
  return scenarios.find((scenario) => scenario.context.scenarioKey === scenarioKey);
}
