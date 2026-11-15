import { describe, expect, it } from 'vitest';

import { mergeMissionStatus, missionStatusRank, runStatusLabel } from './status-labels';

describe('status labels y merge monotónico', () => {
  it('etiqueta estados de misión en español operativo', () => {
    expect(runStatusLabel('pending')).toBe('Pendiente');
    expect(runStatusLabel('running')).toBe('En curso');
    expect(runStatusLabel('completed')).toBe('Completada');
  });

  it('no deja que pending pise running en el cliente', () => {
    expect(mergeMissionStatus('running', 'pending')).toBe('running');
    expect(mergeMissionStatus('pending', 'running')).toBe('running');
    expect(mergeMissionStatus('running', 'completed')).toBe('completed');
    expect(missionStatusRank('running')).toBeGreaterThan(missionStatusRank('pending'));
  });
});
