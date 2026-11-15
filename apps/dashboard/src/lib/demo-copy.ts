import { en, es } from '@agrover/ui-foundation';
import type { TFunction } from 'i18next';

// Only the exact shipped demo phrases are translated. Custom evidence and edited
// snapshots remain verbatim, and switching language never rewrites API records.
const keys = [
  'demoName',
  'demoCrop',
  'demoStage',
  'demoZone',
  'soilMoisture',
  'soilTemperature',
  'soilEc',
  'moistureDescription',
  'temperatureDescription',
  'ecDescription',
  'demoNotes',
] as const;

export function demoCopy(value: string, scenarioKey: string, t: TFunction): string {
  if (scenarioKey !== 'demo-default') return value;
  const key = keys.find((key) => value === en.mission[key] || value === es.mission[key]);
  return key ? t(`mission.${key}`) : value;
}
