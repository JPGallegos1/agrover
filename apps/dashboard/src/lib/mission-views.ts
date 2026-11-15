export const MISSION_VIEWS = [
  'resumen',
  'mapa',
  'flota',
  'hallazgos',
  'alertas',
  'rovertito',
  'clima',
  'config',
] as const;

export type MissionView = (typeof MISSION_VIEWS)[number];

export function isMissionView(value: string | null | undefined): value is MissionView {
  return MISSION_VIEWS.includes(value as MissionView);
}
