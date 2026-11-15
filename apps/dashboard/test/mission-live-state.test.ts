import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  applyMissionLiveMessage,
  createEmptyMissionLiveState,
  shouldAcceptMissionStatus,
} from '../src/lib/mission-live-state.ts';

describe('shouldAcceptMissionStatus', () => {
  it('acepta el primer status', () => {
    assert.equal(shouldAcceptMissionStatus(null, 'pending'), true);
    assert.equal(shouldAcceptMissionStatus(null, 'running'), true);
  });

  it('rechaza estado o secuencia anteriores', () => {
    assert.equal(shouldAcceptMissionStatus('running', 'pending', 0, 0), false);
    assert.equal(shouldAcceptMissionStatus('running', 'running', 5, 2), false);
    assert.equal(shouldAcceptMissionStatus('completed', 'running', 10, 10), false);
  });

  it('acepta avances de estado o cursor', () => {
    assert.equal(shouldAcceptMissionStatus('running', 'completed', 5, 5), true);
    assert.equal(shouldAcceptMissionStatus('running', 'running', 5, 8), true);
  });
});

describe('bug: snapshot atrasado no restaura pending', () => {
  it('reproduce hello(pending) → status(running) → snapshot(pending) y conserva running', () => {
    const runId = 'run-a';
    const state = createEmptyMissionLiveState();

    // Snapshot inicial construido mientras la ejecución aún estaba pending.
    applyMissionLiveMessage(
      state,
      {
        type: 'snapshot',
        runId,
        status: 'pending',
        confirmedSequence: 0,
        totalSequences: null,
        observations: [],
      },
      runId,
    );
    assert.equal(state.status, 'pending');

    // Broadcast canónico al iniciar.
    applyMissionLiveMessage(
      state,
      {
        type: 'status',
        runId,
        status: 'running',
        confirmedSequence: 0,
        totalSequences: 24,
      },
      runId,
    );
    assert.equal(state.status, 'running');
    assert.equal(state.totalSequences, 24);

    // El snapshot atrasado termina después: no puede restaurar pending.
    applyMissionLiveMessage(
      state,
      {
        type: 'snapshot',
        runId,
        status: 'pending',
        confirmedSequence: 0,
        totalSequences: null,
        observations: [],
      },
      runId,
    );
    assert.equal(state.status, 'running');
    assert.equal(state.totalSequences, 24);

    // Observaciones posteriores siguen sin regresar el estado.
    applyMissionLiveMessage(
      state,
      {
        type: 'observation',
        observation: {
          observationId: 'obs:run-a:1',
          runId,
          sequence: 1,
          roverId: 'rover-1',
          capturedAt: new Date(0).toISOString(),
          receivedAt: new Date(0).toISOString(),
          payload: {
            kind: 'rover_sample',
            provenance: 'synthetic',
            roverId: 'rover-1',
            roverLabel: 'Rover 1',
            simulatedAt: new Date(0).toISOString(),
            position: { latitude: 0, longitude: 0 },
            batteryPercent: 90,
            roverStatus: 'active',
            measurements: [],
            stepIndex: 0,
          },
        },
      },
      runId,
    );
    assert.equal(state.status, 'running');
    assert.equal(state.confirmedSequence, 1);
  });
});

describe('avisos en el estado vivo', () => {
  it('acumula notices del snapshot y del broadcast sin mezclar otro runId', () => {
    const runId = 'run-a';
    const state = createEmptyMissionLiveState();

    applyMissionLiveMessage(
      state,
      {
        type: 'snapshot',
        runId,
        status: 'running',
        confirmedSequence: 4,
        totalSequences: 24,
        observations: [],
        notices: [
          {
            noticeId: 'notice:run-a:1',
            runId,
            kind: 'visible_damage_indication',
            recipient: 'agronomist',
            title: 'Indicio',
            alertReason: 'Señal',
            presentationNote: 'Indicio, no diagnóstico',
            roverId: 'rover-1',
            roverLabel: 'Rover 1',
            position: { latitude: 1, longitude: 2 },
            occurredAt: new Date(1_000).toISOString(),
            createdAt: new Date(2_000).toISOString(),
            observationId: 'obs:run-a:4',
            evidence: null,
            associatedMeasurements: [],
            measurementsAssociationNote: 'Sin simultaneidad',
            serviceEffect: null,
          },
        ],
      },
      runId,
    );
    assert.equal(state.notices.length, 1);

    applyMissionLiveMessage(
      state,
      {
        type: 'notice',
        notice: {
          noticeId: 'notice:run-b:1',
          runId: 'run-b',
          kind: 'technical_contingency',
          recipient: 'operations',
          title: 'Otro run',
          alertReason: 'Ignorar',
          presentationNote: 'Otro',
          roverId: 'rover-1',
          roverLabel: 'Rover 1',
          position: { latitude: 0, longitude: 0 },
          occurredAt: new Date(3_000).toISOString(),
          createdAt: new Date(4_000).toISOString(),
          observationId: null,
          evidence: null,
          associatedMeasurements: [],
          measurementsAssociationNote: 'Sin simultaneidad',
          serviceEffect: null,
        },
      },
      runId,
    );
    assert.equal(state.notices.length, 1);

    applyMissionLiveMessage(
      state,
      {
        type: 'notice',
        notice: {
          noticeId: 'notice:run-a:2',
          runId,
          kind: 'technical_contingency',
          recipient: 'operations',
          title: 'Contingencia',
          alertReason: 'Tracción',
          presentationNote: 'Operativo',
          roverId: 'rover-1',
          roverLabel: 'Rover 1',
          position: { latitude: 3, longitude: 4 },
          occurredAt: new Date(5_000).toISOString(),
          createdAt: new Date(6_000).toISOString(),
          observationId: 'obs:run-a:6',
          evidence: null,
          associatedMeasurements: [],
          measurementsAssociationNote: 'Sin simultaneidad',
          serviceEffect: null,
        },
      },
      runId,
    );
    assert.equal(state.notices.length, 2);
    assert.deepEqual(
      state.notices.map((item) => item.noticeId),
      ['notice:run-a:1', 'notice:run-a:2'],
    );
  });
});
